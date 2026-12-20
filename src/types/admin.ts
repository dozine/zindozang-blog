export type AdminPostRow = {
  id: string;
  title: string;
  slug: string;
  status: string | null;
  isPublished: boolean;
  updatedAt: string | null;
  createdAt: string;
  views: number;
  cat: { title: string } | null;
};
export type AdminPostFilters = {
  q: string;
  status: string;
  page: number;
  pages: number;
  count: number;
};
export type AdminCategoryRow = { id: string; title: string; slug: string; count: number };
export type AdminTagRow = { id: string; name: string; count: number };

export type AdminRecentPost = {
  id: string;
  title: string;
  slug: string;
  status: string | null;
  isPublished: boolean;
  updatedAt: Date | null;
};

export type AdminDailyVisitor = { date: string; count: number };
export type AdminPopularPost = { id: string; slug: string; title: string; views: number };
export type AdminVisitorSource = { source: string; count: number };
export type AdminLandingPage = { landingPath: string; count: number };

export type AdminDeletion = {
  label: string;
  onConfirm: () => Promise<unknown>;
  warning: string;
};
