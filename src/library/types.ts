export type BookStatus = "todo" | "reading" | "done";

export interface Book {
  id: string;
  title: string;
  author?: string;
  pdfUrl?: string;
  category?: string;
  pages?: number;      // total
  pagesRead?: number;  // lues
  status: BookStatus;  // dérivé si pages/pagesRead fournis
  progress: number;    // 0..100
  rereadCount?: number;
  createdAt: number;
  updatedAt: number;
}
