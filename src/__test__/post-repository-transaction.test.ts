/** @jest-environment node */
import prisma from "@/lib/db/prisma";
import { updatePost } from "@/server/posts/postService";

jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    post: { findUnique: jest.fn(), update: jest.fn() },
    category: { findUnique: jest.fn() },
    postTag: { create: jest.fn(), deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const email = "author@example.test";
const post = {
  id: "post-1",
  userEmail: email,
  status: "PUBLISHED",
  isPublished: true,
  catSlug: "old",
};
const tx = {
  post: { update: jest.fn(), findUnique: jest.fn() },
  category: { findUnique: jest.fn() },
  tag: { findMany: jest.fn() },
  postTag: { create: jest.fn(), deleteMany: jest.fn() },
};
const input = { title: "Title", desc: "Body", catSlug: "new", tags: ["tag-1"] };

const originalAdminEmail = process.env.MYEMAIL;
afterEach(() => {
  if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalAdminEmail;
});

beforeEach(() => {
  process.env.MYEMAIL = email;
  jest.resetAllMocks();
  jest.mocked(prisma.post.findUnique).mockResolvedValue(post as never);
  jest
    .mocked(prisma.$transaction)
    .mockImplementation(async (callback: unknown) =>
      (callback as (client: typeof tx) => Promise<unknown>)(tx)
    );
  tx.category.findUnique.mockResolvedValue({ slug: "new" });
  tx.tag.findMany.mockResolvedValue([{ id: "tag-1" }]);
  tx.post.findUnique.mockResolvedValue({ ...post, tags: [], user: { id: "user-1" } });
});

test("게시글 수정의 카테고리 확인·태그 교체·본문 저장·결과 조회는 같은 트랜잭션을 사용한다", async () => {
  await updatePost("hello", input, email);

  expect(tx.category.findUnique).toHaveBeenCalledWith({ where: { slug: "new" } });
  expect(tx.postTag.deleteMany).toHaveBeenCalledWith({ where: { postId: post.id } });
  expect(tx.postTag.create).toHaveBeenCalledWith({ data: { postId: post.id, tagId: "tag-1" } });
  expect(tx.post.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: post.id } }));
  expect(tx.post.findUnique).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: post.id } })
  );
  expect(prisma.category.findUnique).not.toHaveBeenCalled();
  expect(prisma.postTag.deleteMany).not.toHaveBeenCalled();
  expect(prisma.postTag.create).not.toHaveBeenCalled();
  expect(prisma.post.update).not.toHaveBeenCalled();
});

test("변경할 카테고리가 없으면 트랜잭션 안에서 오류를 던지고 쓰기 작업을 시작하지 않는다", async () => {
  tx.category.findUnique.mockResolvedValue(null);
  await expect(updatePost("hello", input, email)).rejects.toMatchObject({
    code: "CATEGORY_NOT_FOUND",
  });
  expect(tx.postTag.deleteMany).not.toHaveBeenCalled();
  expect(tx.post.update).not.toHaveBeenCalled();
  expect(tx.postTag.create).not.toHaveBeenCalled();
});
