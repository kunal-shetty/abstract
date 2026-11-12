"use client";
import { useState } from "react";
import type { Paper } from "@/lib/types";
import { SummaryView } from "./SummaryView";
import { ReportDialog } from "./Sheets";

export function PaperPage({ paper }: { paper: Paper }) {
  const [report, setReport] = useState(false);
  return (
    <>
      <SummaryView paper={paper} onReport={() => setReport(true)} />
      {report && <ReportDialog paper={paper} onClose={() => setReport(false)} />}
    </>
  );
}
