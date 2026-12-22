import { Suspense } from "react";
import PostEditor from "@/components/postEditor/PostEditor";

export default function WritePage() {
  return (
    <Suspense fallback={null}>
      <PostEditor />
    </Suspense>
  );
}
