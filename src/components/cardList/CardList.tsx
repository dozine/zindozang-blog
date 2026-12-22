import { POST_PER_PAGE } from "@/lib/constants/post";
import React from "react";
import styles from "./cardList.module.css";
import Pagination from "../pagination/Pagination";
import Card from "../card/Card";
import type { PostView } from "@/types/post";

interface CardListProps {
  page: number;
  posts: PostView[];
  count: number;
}

const CardList = ({ page, posts, count }: CardListProps) => {
  const totalPages = Math.max(1, Math.ceil(count / POST_PER_PAGE));

  return (
    <div className={styles.container}>
      <div className={styles.posts}>
        {posts.length > 0 ? (
          posts.map((item, index) => <Card key={item.id} item={item} priority={index < 3} />)
        ) : (
          <p>POST가 없습니다.</p>
        )}
      </div>
      <Pagination page={page} totalPages={totalPages} />
    </div>
  );
};
export default CardList;
