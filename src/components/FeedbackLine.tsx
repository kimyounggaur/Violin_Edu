import { motion } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";

export type Feedback = { tone: "good" | "try"; text: string } | null;

export function FeedbackLine({ feedback }: { feedback: Exclude<Feedback, null> }) {
  const Icon = feedback.tone === "good" ? CheckCircle2 : XCircle;
  return (
    <motion.div
      className={`feedback ${feedback.tone}`}
      role="status"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, x: feedback.tone === "try" ? [0, -6, 6, -4, 4, 0] : 0 }}
    >
      <Icon size={18} />
      {feedback.text}
    </motion.div>
  );
}
