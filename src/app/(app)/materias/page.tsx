import type { Metadata } from "next";
import { SubjectsView } from "@/features/subjects/components/subjects-view";

export const metadata: Metadata = {
  title: "Matérias",
};

export default function SubjectsPage() {
  return <SubjectsView />;
}
