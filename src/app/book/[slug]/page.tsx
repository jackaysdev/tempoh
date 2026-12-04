import type { Metadata } from "next";
import { Suspense } from "react";
import BookingPage from "./BookingPage";

export const metadata: Metadata = {
  title: "Book a private lesson · tempoh",
  // Booking pages are personal links, not something to show in search results.
  robots: { index: false, follow: false },
};

// The booking link's name is read in the browser, so this page can be served as a static shell.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <BookingPage />
    </Suspense>
  );
}
