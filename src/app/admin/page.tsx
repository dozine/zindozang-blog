import Link from "next/link";
import prisma from "@/lib/db/prisma";
import { getAdminEmail } from "@/lib/services/adminSession";
import { publishedPostWhere } from "@/lib/data/postStatus";
import styles from "./admin.module.css";

export default async function AdminPage() {
  const email = await getAdminEmail();
  const owner = { userEmail: email };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  const [published, privateCount, drafts, visitor, total, recent] = await Promise.all([
    prisma.post.count({ where: { ...owner, AND: [publishedPostWhere], isPublished: true } }),
    prisma.post.count({ where: { ...owner, AND: [publishedPostWhere], isPublished: false } }),
    prisma.post.count({ where: { ...owner, status: "DRAFT" } }),
    prisma.visitor.findUnique({ where: { date: today } }),
    prisma.siteStats.findUnique({ where: { id: "main" } }),
    prisma.post.findMany({
      where: owner,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: 5,
      select: { id: true, title: true, slug: true, status: true, isPublished: true },
    }),
  ]);
  return (
    <>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>MY BLOG WORKSPACE</p>
          <h1>대시보드</h1>
          <p>블로그 현황과 최근 작업한 글을 확인하세요.</p>
        </div>
        <Link href="/write" className={styles.primary}>
          새 글 작성
        </Link>
      </header>
      <div className={styles.stats}>
        {[
          ["오늘 방문자", visitor?.count ?? 0],
          ["누적 방문자", total?.totalVisitors ?? 0],
          ["공개 글", published],
          ["비공개 글", privateCount],
          ["임시저장", drafts],
        ].map(([label, value]) => (
          <article key={label}>
            <p>{label}</p>
            <strong>{Number(value).toLocaleString("ko-KR")}</strong>
          </article>
        ))}
      </div>
      <p className={styles.hint}>오늘 방문자는 한국 시간 기준입니다.</p>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2>최근 작업한 글</h2>
          <Link href="/admin/posts">글 전체 보기</Link>
        </div>
        <ul className={styles.items}>
          {recent.map((post) => (
            <li key={post.id}>
              <Link
                href={
                  post.status === "DRAFT"
                    ? `/write?draft=${encodeURIComponent(post.id)}`
                    : `/write?edit=true&slug=${encodeURIComponent(post.slug)}`
                }
              >
                {post.title || "제목 없는 글"}
              </Link>
              <span className={styles.badge}>
                {post.status === "DRAFT" ? "임시저장" : post.isPublished ? "공개" : "비공개"}
              </span>
            </li>
          ))}
        </ul>
        {!recent.length && <p className={styles.empty}>아직 작성한 글이 없습니다.</p>}
      </section>
    </>
  );
}
