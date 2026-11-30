import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import PostSettingModal from "@/components/postSettingModal/PostSettingModal";

let mockCreatingTag = false;
beforeEach(() => {
  mockCreatingTag = false;
});

jest.mock("@/queries/tag", () => ({
  useCreateTag: () => ({ mutateAsync: jest.fn(), isPending: mockCreatingTag }),
}));
function Fixture({ editing = false }: { editing?: boolean }) {
  const [slug, setSlug] = useState(editing ? "existing-address" : "");
  return (
    <PostSettingModal
      isOpen
      onClose={() => {}}
      postTitle="원래 글 제목"
      slugInput={slug}
      setSlugInput={setSlug}
      isEditing={editing}
      catSlug=""
      setCatSlug={() => {}}
      isPublished={false}
      setIsPublished={() => {}}
      tagInput=""
      setTagInput={() => {}}
      tags={[]}
      setTags={() => {}}
      categories={[]}
      availableTags={[]}
      onPublish={() => {}}
      onSaveDraft={() => {}}
      uploadedImages={[]}
      thumbnailImg=""
      setThumbnailImg={() => {}}
    />
  );
}
test("선택 주소 입력란을 비워두면 제목 기반 예상 주소를 표시한다", () => {
  render(<Fixture />);
  expect(screen.getByText("예상 주소: /posts/원래-글-제목")).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/게시글 주소/), { target: { value: "Custom URL" } });
  expect(screen.getByText("예상 주소: /posts/custom-url")).toBeTruthy();
});
test("게시글 수정에서는 현재 주소를 읽기 전용으로 표시한다", () => {
  render(<Fixture editing />);
  expect((screen.getByLabelText("게시글 주소") as HTMLInputElement).readOnly).toBe(true);
  expect(screen.getByDisplayValue("existing-address")).toBeTruthy();
  expect(screen.getByText("제목을 수정해도 게시글 주소는 유지됩니다.")).toBeTruthy();
});

test("태그 생성 중에는 설정 변경과 초안 저장·게시를 막고 완료 후 다시 허용한다", () => {
  mockCreatingTag = true;
  const { rerender } = render(<Fixture />);
  expect((screen.getByRole("button", { name: "초안 저장" }) as HTMLButtonElement).disabled).toBe(
    true
  );
  expect((screen.getByRole("button", { name: "비공개 게시" }) as HTMLButtonElement).disabled).toBe(
    true
  );
  expect(screen.getByLabelText(/게시글 주소/).closest("fieldset")?.disabled).toBe(true);
  expect((screen.getByRole("button", { name: "취소" }) as HTMLButtonElement).disabled).toBe(true);
  mockCreatingTag = false;
  rerender(<Fixture />);
  expect((screen.getByRole("button", { name: "초안 저장" }) as HTMLButtonElement).disabled).toBe(
    false
  );
  expect((screen.getByRole("button", { name: "비공개 게시" }) as HTMLButtonElement).disabled).toBe(
    false
  );
});
