"use client";

import Link from "next/link";
import styles from "./categoryList.module.css";
import type { CategoryData } from "@/types/category";
import { useHorizontalScroll } from "@/hooks/category/useHorizontalScroll";
import { useCategoriesQuery } from "@/queries/category";

interface CategoryListClientProps {
  initialCategories: CategoryData[];
}

const CategoryListClient = ({ initialCategories }: CategoryListClientProps) => {
  const { data: categories = [], error, isLoading } = useCategoriesQuery(true, initialCategories);
  const {
    sliderRef,
    handleMouseDown,
    handleMouseUp,
    handleMouseMove,
    handleTouchStart,
    handleTouchMove,
  } = useHorizontalScroll();

  if (error) {
    return <div>카테고리를 불러올 수 없습니다.</div>;
  }

  if (isLoading && categories.length === 0) {
    return <div className={styles.loading}>카테고리 로딩 중...</div>;
  }

  return (
    <div className={styles.container}>
      <div className={styles.sliderContainer}>
        {/* 왼쪽 레이블 */}
        <div className={styles.label}>
          <span>Categories</span>
        </div>
        <div className={styles.divider} />
        <div
          className={styles.categoriesSlider}
          ref={sliderRef}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onMouseMove={handleMouseMove}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleMouseUp}
          onTouchMove={handleTouchMove}
        >
          <div className={styles.categories}>
            <Link href="/blog" className={`${styles.category} ${styles.allCategory}`}>
              <span className={styles.categoryText}>All</span>
            </Link>
            {categories.map((item) => (
              <Link href={`/blog?cat=${item.slug}`} className={styles.category} key={item.id}>
                <span className={styles.categoryText}>{item.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoryListClient;
