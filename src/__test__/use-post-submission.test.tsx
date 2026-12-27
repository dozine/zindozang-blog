import type { Dispatch } from "react";
import { act, renderHook } from "@testing-library/react";
import { usePostSubmission } from "@/hooks/post/usePostSubmission";
import type { DraftContent, DraftResponse } from "@/types/api/draft";

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockSave = jest.fn();
const mockPublish = jest.fn();
jest.mock("@/queries/post", () => ({
  useCreatePost: () => ({ mutateAsync: mockCreate, isPending: false }),
  useUpdatePost: () => ({ mutateAsync: mockUpdate, isPending: false }),
}));
jest.mock("@/queries/draft", () => ({
  useSaveDraft: () => ({ mutateAsync: mockSave, isPending: false }),
  usePublishDraft: () => ({ mutateAsync: mockPublish, isPending: false }),
}));
const content: DraftContent = {
  title: "제목",
  value: "본문",
  slugInput: "custom",
  fontFamily: "serif",
  uploadedImages: ["one.png", "two.png"],
  thumbnailImg: "two.png",
  catSlug: "",
  tags: [{ id: "tag-one", name: "태그" }],
  isPublished: true,
  tagInput: "",
};
const draft: DraftResponse = {
  id: "draft-one",
  updatedAt: "2026-11-29T00:00:00Z",
  content,
};
const options = {
  isEditing: false,
  editSlug: "",
  draft: null as DraftResponse | null,
  uploading: false,
};

beforeEach(() => {
  jest.resetAllMocks();
  mockCreate.mockResolvedValue({ slug: "created" });
  mockPublish.mockResolvedValue({ slug: "published" });
  mockSave.mockResolvedValue(draft);
});

test("새 글 요청은 썸네일과 태그 ID를 변환하고 직접 입력한 주소를 포함한다", async () => {
  const { result } = renderHook(() => usePostSubmission(options));
  await expect(result.current.publish(content)).resolves.toEqual({
    status: "success",
    slug: "created",
    updated: false,
  });
  expect(mockCreate).toHaveBeenCalledWith({
    title: "제목",
    desc: "본문",
    fontFamily: "serif",
    img: ["two.png", "one.png"],
    catSlug: null,
    tags: ["tag-one"],
    isPublished: true,
    slug: "custom",
  });
});

test("수정은 기존 주소를 사용하며 요청 본문에 새 주소를 넣지 않는다", async () => {
  const { result } = renderHook(() =>
    usePostSubmission({ ...options, isEditing: true, editSlug: "original" })
  );
  await expect(result.current.publish(content)).resolves.toEqual({
    status: "success",
    slug: "original",
    updated: true,
  });
  expect(mockUpdate.mock.calls[0][0].slug).toBe("original");
  expect(mockUpdate.mock.calls[0][0].body).not.toHaveProperty("slug");
  expect(mockUpdate.mock.calls[0][0].body.img).toEqual(["two.png", "one.png"]);
  expect(mockCreate).not.toHaveBeenCalled();
});

test("초안 발행은 ID와 저장 버전을 전달하고 신규 생성을 호출하지 않는다", async () => {
  const { result } = renderHook(() => usePostSubmission({ ...options, draft }));
  await result.current.publish(content);
  expect(mockPublish).toHaveBeenCalledWith({
    id: draft.id,
    body: expect.objectContaining({
      updatedAt: draft.updatedAt,
      slug: "custom",
      img: ["two.png", "one.png"],
    }),
  });
  expect(mockCreate).not.toHaveBeenCalled();
});

test("제목과 본문이 비어도 초안은 저장하며 기존 ID와 버전을 유지한다", async () => {
  const { result } = renderHook(() => usePostSubmission({ ...options, draft }));
  const empty = { ...content, title: "", value: "" };
  await result.current.save(empty);
  expect(mockSave).toHaveBeenCalledWith({
    id: draft.id,
    updatedAt: draft.updatedAt,
    content: empty,
  });
  await expect(result.current.publish(empty)).resolves.toEqual({
    status: "invalid",
    message: "제목을 입력해주세요.",
  });
  expect(mockPublish).not.toHaveBeenCalled();
});

test("업로드 중에는 초안 저장과 발행 요청을 보내지 않는다", async () => {
  const { result } = renderHook(() => usePostSubmission({ ...options, uploading: true }));
  await expect(result.current.save(content)).resolves.toEqual({ status: "blocked" });
  await expect(result.current.publish(content)).resolves.toEqual({ status: "blocked" });
  expect(mockSave).not.toHaveBeenCalled();
  expect(mockCreate).not.toHaveBeenCalled();
});

test("저장 진행 중 발행을 차단하고 실패 후에는 재시도를 허용한다", async () => {
  let rejectSave!: Dispatch<Error>;
  mockSave.mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        rejectSave = reject;
      })
  );
  const { result } = renderHook(() => usePostSubmission(options));
  const pending = result.current.save(content);
  const failure = expect(pending).rejects.toThrow("저장 실패");
  await expect(result.current.publish(content)).resolves.toEqual({ status: "blocked" });
  await act(async () => {
    rejectSave(new Error("저장 실패"));
    await failure;
  });
  await expect(result.current.publish(content)).resolves.toMatchObject({ status: "success" });
  expect(mockCreate).toHaveBeenCalledTimes(1);
});

test.each([
  {
    thumbnailImg: "two.png",
    uploadedImages: ["one.png", "two.png", "one.png", ""],
    expected: ["two.png", "one.png"],
  },
  { thumbnailImg: "", uploadedImages: ["one.png", "two.png"], expected: ["one.png", "two.png"] },
  { thumbnailImg: "", uploadedImages: [], expected: [] },
])(
  "전체 사진을 보존하며 빈 URL과 중복을 제거한다: $expected",
  async ({ thumbnailImg, uploadedImages, expected }) => {
    const { result } = renderHook(() => usePostSubmission(options));
    await result.current.publish({ ...content, thumbnailImg, uploadedImages });
    expect(mockCreate.mock.calls[0][0].img).toEqual(expected);
  }
);

test.each([
  [{ ...content, title: " " }, "제목을 입력해주세요."],
  [{ ...content, value: " " }, "내용을 입력해주세요."],
  [{ ...content, tags: [{ id: " ", name: "잘못된 태그" }] }, "유효한 태그 ID가 필요합니다."],
  [
    { ...content, tags: Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: String(i) })) },
    "태그는 최대 5개까지만 추가할 수 있습니다.",
  ],
])("게시 폼은 잘못된 입력을 요청 전에 차단한다", async (input, message) => {
  const { result } = renderHook(() => usePostSubmission(options));
  await expect(result.current.publish(input)).resolves.toEqual({ status: "invalid", message });
  expect(mockCreate).not.toHaveBeenCalled();
  expect(mockPublish).not.toHaveBeenCalled();
  expect(mockUpdate).not.toHaveBeenCalled();
});

test("수정 폼도 잘못된 입력을 요청 전에 차단한다", async () => {
  const { result } = renderHook(() =>
    usePostSubmission({ ...options, isEditing: true, editSlug: "original" })
  );
  await expect(result.current.publish({ ...content, title: " " })).resolves.toMatchObject({
    status: "invalid",
  });
  expect(mockUpdate).not.toHaveBeenCalled();
});

test("초안 폼은 잘못된 저장 버전으로 저장하거나 발행하지 않는다", async () => {
  const { result } = renderHook(() =>
    usePostSubmission({ ...options, draft: { ...draft, updatedAt: "잘못된 날짜" } })
  );
  await expect(result.current.save(content)).resolves.toMatchObject({ status: "invalid" });
  await expect(result.current.publish(content)).resolves.toMatchObject({ status: "invalid" });
  expect(mockSave).not.toHaveBeenCalled();
  expect(mockPublish).not.toHaveBeenCalled();
});
