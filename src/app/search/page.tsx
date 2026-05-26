import { Suspense } from "react";
import SearchContent from "./search-content";

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-8 text-center text-muted-foreground">Memuat pencarian...</div>}>
      <SearchContent />
    </Suspense>
  );
}
