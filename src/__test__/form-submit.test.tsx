import "@testing-library/jest-dom";
import React, { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AddCategoryModal from "@/components/modal/categoryModal/AddCategoryModal";
import DeleteCategoryModal from "@/components/modal/categoryModal/DeleteCategoryModal";
import DeleteTagModal from "@/components/modal/tagModal/DeleteTagModal";
import PostSettingModal from "@/components/postSettingModal/PostSettingModal";
import { addCategory, deleteCategory } from "@/lib/api/categoryApi";
import { createTag, deleteTag } from "@/lib/api/tagApi";
import type { TagData } from "@/types/tag";

jest.mock("@/lib/api/categoryApi", () => ({ addCategory: jest.fn(), deleteCategory: jest.fn() }));
jest.mock("@/lib/api/tagApi", () => ({ createTag: jest.fn(), deleteTag: jest.fn() }));

function renderForm(children: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
const category = { id: "cat-1", title: "Notes", slug: "notes", img: null };
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(addCategory).mockResolvedValue(category);
  jest.mocked(deleteCategory).mockResolvedValue(undefined);
  jest.mocked(deleteTag).mockResolvedValue(undefined);
  jest
    .mocked(createTag)
    .mockResolvedValue({ status: "created", tag: { id: "tag-1", name: "React" } });
});

test("카테고리 추가는 Enter로 한 번 제출한다", async () => {
  const user = userEvent.setup();
  const onClose = jest.fn();
  const onSuccess = jest.fn().mockResolvedValue(undefined);
  renderForm(<AddCategoryModal isOpen onClose={onClose} onSuccess={onSuccess} />);
  await user.type(screen.getByRole("textbox", { name: "카테고리 이름" }), " Notes {Enter}");
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(addCategory).toHaveBeenCalledTimes(1);
  expect(jest.mocked(addCategory).mock.calls[0][0]).toBe("Notes");
});

test("잘못된 카테고리 입력은 폼 검증으로 차단하고 기본 제출을 막는다", async () => {
  renderForm(<AddCategoryModal isOpen onClose={jest.fn()} onSuccess={jest.fn()} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "한글" } });
  expect(fireEvent.submit(screen.getByRole("form", { name: "카테고리 추가" }))).toBe(false);
  expect(await screen.findByRole("alert")).toHaveTextContent("영문, 숫자, 공백, 하이픈");
  expect(addCategory).not.toHaveBeenCalled();
});

test("카테고리 추가 폼은 처리 중 연속 submit을 무시한다", async () => {
  let finish!: (value: typeof category) => void;
  jest.mocked(addCategory).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const onClose = jest.fn();
  renderForm(
    <AddCategoryModal isOpen onClose={onClose} onSuccess={jest.fn().mockResolvedValue(undefined)} />
  );
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Notes" } });
  const form = screen.getByRole("form", { name: "카테고리 추가" });
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => expect(addCategory).toHaveBeenCalledTimes(1));
  await act(async () => {
    finish(category);
  });
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});

test.each(["category", "tag"])(
  "%s 삭제는 폼 제출로 실행하고 취소는 제출하지 않는다",
  async (kind) => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    const onSuccess = jest.fn().mockResolvedValue(undefined);
    renderForm(
      kind === "category" ? (
        <DeleteCategoryModal
          isOpen
          categories={[category]}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      ) : (
        <DeleteTagModal
          isOpen
          tags={[{ id: "tag-1", name: "React", _count: { posts: 0 } }]}
          onClose={onClose}
          onSuccessDelete={onSuccess}
        />
      )
    );
    const remove = kind === "category" ? deleteCategory : deleteTag;
    await user.selectOptions(screen.getByRole("combobox"), kind === "category" ? "cat-1" : "tag-1");
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
    const form = screen.getByRole("form", {
      name: kind === "category" ? "카테고리 삭제" : "태그 삭제",
    });
    expect(fireEvent.submit(form)).toBe(false);
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  }
);

function setupSettings({
  onPublish = jest.fn(),
  onSaveDraft = jest.fn(),
  onClose = jest.fn(),
} = {}) {
  function Fixture() {
    const [slug, setSlug] = useState("");
    const [tagInput, setTagInput] = useState("");
    const [tags, setTags] = useState<TagData[]>([]);
    return (
      <PostSettingModal
        isOpen
        postTitle="Title"
        slugInput={slug}
        setSlugInput={setSlug}
        onClose={onClose}
        catSlug=""
        setCatSlug={jest.fn()}
        isPublished={false}
        setIsPublished={jest.fn()}
        tagInput={tagInput}
        setTagInput={setTagInput}
        tags={tags}
        setTags={setTags}
        categories={[]}
        availableTags={[]}
        onSaveDraft={onSaveDraft}
        onPublish={onPublish}
        uploadedImages={[]}
        thumbnailImg=""
        setThumbnailImg={jest.fn()}
      />
    );
  }
  renderForm(<Fixture />);
  return { onPublish, onSaveDraft, onClose };
}

test("게시 설정의 주소 입력에서 Enter는 게시만 실행한다", async () => {
  const user = userEvent.setup();
  const { onPublish, onSaveDraft } = setupSettings();
  await user.type(screen.getByLabelText(/게시글 주소/), "hello{Enter}");
  await waitFor(() => expect(onPublish).toHaveBeenCalledTimes(1));
  expect(onSaveDraft).not.toHaveBeenCalled();
});

test("초안 저장과 취소 버튼은 게시 폼을 제출하지 않는다", async () => {
  const user = userEvent.setup();
  const { onPublish, onSaveDraft, onClose } = setupSettings();
  await user.click(screen.getByRole("button", { name: "초안 저장" }));
  expect(onSaveDraft).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "취소" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onPublish).not.toHaveBeenCalled();
});

test.each(["enter", "button"])("태그 추가·제거는 게시를 실행하지 않는다: %s", async (method) => {
  const user = userEvent.setup();
  const { onPublish, onSaveDraft } = setupSettings();
  const input = screen.getByPlaceholderText("태그 입력 (최대 5개)");
  await user.type(input, method === "enter" ? "React{Enter}" : "React");
  if (method === "button") await user.click(screen.getByRole("button", { name: "태그 추가" }));
  await waitFor(() => expect(createTag).toHaveBeenCalledTimes(1));
  await user.click(await screen.findByRole("button", { name: "React 태그 제거" }));
  expect(onPublish).not.toHaveBeenCalled();
  expect(onSaveDraft).not.toHaveBeenCalled();
});

test("초안 저장 처리 중에는 강제로 submit해도 게시하지 않는다", async () => {
  let finish!: () => void;
  const onSaveDraft = jest.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      })
  );
  const { onPublish } = setupSettings({ onSaveDraft });
  fireEvent.click(screen.getByRole("button", { name: "초안 저장" }));
  fireEvent.submit(screen.getByRole("form", { name: "저장 및 게시" }));
  expect(onSaveDraft).toHaveBeenCalledTimes(1);
  expect(onPublish).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "비공개 게시" })).toBeDisabled();
  await act(async () => {
    finish();
  });
  expect(screen.getByRole("button", { name: "비공개 게시" })).toBeEnabled();
});
