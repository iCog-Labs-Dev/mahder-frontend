"use client";

import { useCallback } from "react";
import axios from "axios";
import { useSession } from "next-auth/react";

export interface EvaluationMetric {
  key: string;
  label: string;
  description: string;
}

export interface EvaluationRubric {
  metrics: EvaluationMetric[];
  scale_max: number;
}

export interface EvaluationResults {
  rubric: EvaluationRubric;
  questions: number;
  reviewed_questions: number;
  independently_reviewed_questions: number;
  submitted_reviews: number;
  active_evaluators: number;
  expected_reviews: number;
  models: {
    name: string;
    metrics: (EvaluationMetric & {
      rating_count: number;
      total_score: number;
      average_score: number | null;
      distribution: { score: number; count: number }[];
    })[];
  }[];
}

export interface EvaluationReview {
  rubric: EvaluationRubric;
  qid: number;
  question_id: string;
  question: string;
  version: number;
  status: "draft" | "submitted";
  answers: {
    id: string;
    label: string;
    text: string;
    ratings: Record<string, number>;
  }[];
}

export interface EvaluationQuestions {
  rubric: EvaluationRubric;
  name: string;
  result: {
    qid: number;
    question_id: string;
    question: string;
    status: string;
  }[];
  total: number;
  submitted: number;
  page: number;
  totalPages: number;
}

export interface EvaluationImport {
  models: string[];
  rows: number;
  added: number;
  skipped: number;
  sample: { question_id: string; question: string; answers: string[] }[];
}

export interface EvaluationEvaluator {
  id: string;
  first_name: string | null;
  last_name: string | null;
  active: boolean;
}

export interface EvaluationSubmissions {
  evaluators: EvaluationEvaluator[];
  result: {
    qid: number;
    question_id: string;
    question: string;
    submitted_evaluator_ids: string[];
  }[];
  total: number;
  page: number;
  totalPages: number;
}

export interface EvaluationSubmission {
  qid: number;
  question_id: string;
  question: string;
  evaluator: EvaluationEvaluator;
  rubric: EvaluationRubric;
  status: "pending" | "submitted";
  submitted_at: string | null;
  answers: {
    model: string;
    text: string;
    ratings: Record<string, number> | null;
  }[];
}

export function evaluationError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string") return message;
  }
  return error instanceof Error
    ? error.message
    : "The request failed. Please try again.";
}

export function useEvaluationApi(taskId: string) {
  const { data: session } = useSession();
  const token = session?.access_token;
  const request = useCallback(
    async <T>(
      path: string,
      method: "get" | "post" | "put" = "get",
      data?: unknown,
    ): Promise<T> => {
      if (!token) throw new Error("Please sign in.");
      const response = await axios({
        url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/model-evaluation/tasks/${taskId}/${path}`,
        method,
        data,
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data.data as T;
    },
    [taskId, token],
  );

  const download = async (format: "xlsx" | "csv" = "xlsx") => {
    if (!token) throw new Error("Please sign in.");
    const response = await axios
      .get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/model-evaluation/tasks/${taskId}/export?format=${format}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
        },
      )
      .catch(async (cause: unknown) => {
        if (axios.isAxiosError(cause) && cause.response?.data instanceof Blob) {
          let message: unknown;
          try {
            message = JSON.parse(await cause.response.data.text()).message;
          } catch {
            // Fall back to the normal request error for a non-JSON response.
          }
          if (typeof message === "string") throw new Error(message);
        }
        throw cause;
      });
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `evaluation-${taskId}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return { request, download, ready: !!token, userId: session?.user?.id };
}
