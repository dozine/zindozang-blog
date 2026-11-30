import { useState } from "react";
import { act, renderHook } from "@testing-library/react";
import { useEditorImages } from "@/hooks/post/useEditorImages";

function useEditor(initial: string) {
  const [value, setValue] = useState(initial);
  return { value, setValue, ...useEditorImages({ value, setValue }) };
}

test("사진 삭제는 본문과 목록을 갱신하고 삭제된 썸네일을 다음 사진으로 대체한다", () => {
  const { result } = renderHook(() => useEditor("![](one.png)\n\n![](two.png)"));
  act(() =>
    result.current.restoreImages({
      uploadedImages: ["one.png", "two.png"],
      thumbnailImg: "one.png",
    })
  );
  act(() => result.current.removeImage(0));
  expect(result.current.uploadedImages).toEqual(["two.png"]);
  expect(result.current.thumbnailImg).toBe("two.png");
  expect(result.current.value).not.toContain("one.png");
  expect(result.current.value).toContain("two.png");
  act(() => result.current.removeImage(0));
  expect(result.current.uploadedImages).toEqual([]);
  expect(result.current.thumbnailImg).toBe("");
});

test("추가 업로드는 선택한 썸네일을 유지하고 마지막 본문 뒤에 사진을 순서대로 삽입한다", () => {
  const { result } = renderHook(() => useEditor("내용"));
  act(() => result.current.handleImagesUploaded(["one.png", "two.png"]));
  expect(result.current.thumbnailImg).toBe("one.png");
  act(() => result.current.setThumbnailImg("two.png"));
  act(() => result.current.setValue((previous) => previous + "추가 내용"));
  act(() => result.current.handleImagesUploaded(["three.png"]));
  expect(result.current.thumbnailImg).toBe("two.png");
  expect(result.current.uploadedImages).toEqual(["one.png", "two.png", "three.png"]);
  expect(result.current.value.indexOf("three.png")).toBeGreaterThan(
    result.current.value.indexOf("추가 내용")
  );
});

test("캡션 변경과 그리드 삽입은 기존 사진 설명을 보존하고 선택창을 닫는다", () => {
  const { result } = renderHook(() => useEditor("![](one.png)\n\n![](two.png)"));
  act(() => result.current.changeCaption("one.png", "사진 설명"));
  expect(result.current.imageCaptions.get("one.png")).toBe("사진 설명");
  expect(result.current.gridImages).toEqual(["one.png", "two.png"]);
  act(() => result.current.openGrid(2, 0));
  act(() => result.current.insertGrid(["one.png", "two.png"]));
  expect(result.current.value).toContain('class="img-grid-2"');
  expect(result.current.value).toContain("사진 설명");
  expect(result.current.gridColumns).toBeNull();
});
