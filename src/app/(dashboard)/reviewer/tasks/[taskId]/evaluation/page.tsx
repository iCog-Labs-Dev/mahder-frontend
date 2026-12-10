"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import AuthenticatedPage from "@/app/components/layout/AuthenticatedPage";
import { Button } from "@/components/ui/button";
import {
  EvaluationQuestions,
  EvaluationReview,
  evaluationError,
  useEvaluationApi,
} from "@/lib/hooks/useModelEvaluation";

function needsPreview(text: string) {
  return text.length > 600 || text.split("\n").length > 6;
}

export default function EvaluationPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const { request, ready, userId } = useEvaluationApi(taskId);
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<EvaluationReview | null>(null);
  const [ratings, setRatings] = useState<
    Record<string, Record<string, number>>
  >({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const questions = useQuery({
    queryKey: ["model-evaluation-questions", taskId, userId, page],
    queryFn: () => request<EvaluationQuestions>(`questions?page=${page}`),
    enabled: ready,
    retry: false,
  });

  const open = async (qid: number) => {
    if (dirty) {
      setError("Save your draft before opening another question.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await request<EvaluationReview>(
        `questions/${qid}/open`,
        "post",
      );
      setReview(data);
      setRatings(
        Object.fromEntries(
          data.answers.map((answer) => [answer.id, answer.ratings]),
        ),
      );
      setExpanded([]);
      setDirty(false);
    } catch (cause) {
      setError(evaluationError(cause));
    } finally {
      setBusy(false);
    }
  };

  const save = async (submit: boolean) => {
    if (!review) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await request<EvaluationReview>(
        `questions/${review.qid}/review`,
        "put",
        { version: review.version, ratings, submit },
      );
      setReview(data);
      setDirty(false);
      setMessage(submit ? "Review submitted. Thank you." : "Draft saved.");
      await questions.refetch();
    } catch (cause) {
      setError(evaluationError(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthenticatedPage loadingMessage="Loading evaluation…">
      <div className="p-4 space-y-5">
        <Link href="/reviewer/tasks" className="text-sm text-primary underline">
          Back to tasks
        </Link>
        <h1 className="text-xl font-semibold">
          {questions.data?.name || "Model evaluation"}
        </h1>
        <p className="text-sm text-gray-600">
          Answers are anonymous and shuffled when opened. Read every answer
          fully, then rate every selected metric under each answer from 1 (bad)
          to {questions.data?.rubric.scale_max || 5} (excellent).
        </p>
        <p className="text-sm text-gray-600">
          Use the metric definitions shown below. Equal scores are allowed. Save
          drafts before leaving; submitted reviews are final.
        </p>
        {error && (
          <div role="alert" className="space-y-2 text-sm text-red-700">
            <p>{error}</p>
            {review && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDirty(false);
                  setReview(null);
                  setRatings({});
                  setError("");
                }}
              >
                Discard unsaved scores and reopen
              </Button>
            )}
          </div>
        )}
        {message && (
          <p role="status" className="text-sm text-green-700">
            {message}
          </p>
        )}
        <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="space-y-3">
            <p className="text-sm">
              {questions.data?.submitted || 0} / {questions.data?.total || 0}{" "}
              submitted
            </p>
            {questions.isPending ? (
              <p>Loading questions…</p>
            ) : questions.error ? (
              <p role="alert" className="text-red-700">
                {evaluationError(questions.error)}
              </p>
            ) : questions.data?.total === 0 ? (
              <p>No questions imported yet.</p>
            ) : (
              questions.data?.result.map((question) => (
                <button
                  key={question.qid}
                  disabled={busy}
                  onClick={() => open(question.qid)}
                  className={`w-full text-left rounded border p-3 text-sm ${review?.qid === question.qid ? "border-primary bg-blue-50" : "border-gray-200"}`}
                >
                  <span className="font-medium">
                    Question {question.question_id}
                  </span>
                  <span className="block text-xs text-gray-500">
                    {question.status.replace("_", " ")}
                  </span>
                  <span className="block mt-1">
                    {question.question.slice(0, 110)}
                    {question.question.length > 110 ? "…" : ""}
                  </span>
                </button>
              ))
            )}
            <div className="flex items-center gap-3 text-sm">
              <Button
                variant="outline"
                disabled={busy || page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span>
                {page} / {questions.data?.totalPages || 1}
              </span>
              <Button
                variant="outline"
                disabled={busy || page >= (questions.data?.totalPages || 1)}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </aside>
          <main className="min-w-0 space-y-4">
            {!review ? (
              <p className="rounded border border-gray-200 p-5 text-gray-500">
                Choose a question to see all answers.
              </p>
            ) : (
              <>
                <div className="rounded border border-gray-200 bg-white p-5">
                  <h2 className="font-semibold">
                    Question {review.question_id}
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap break-words">
                    {review.question}
                  </p>
                </div>
                {review.answers.map((answer) => (
                  <fieldset
                    key={answer.id}
                    className="min-w-0 rounded border border-gray-200 bg-white p-5"
                  >
                    <legend className="px-1 font-semibold">
                      {answer.label}
                    </legend>
                    <p
                      className={`whitespace-pre-wrap break-words ${!expanded.includes(answer.id) && needsPreview(answer.text) ? "line-clamp-6" : ""}`}
                    >
                      {expanded.includes(answer.id) ||
                      !needsPreview(answer.text)
                        ? answer.text
                        : `${answer.text.slice(0, 600)}…`}
                    </p>
                    {needsPreview(answer.text) && (
                      <button
                        type="button"
                        className="mt-2 text-sm text-primary underline"
                        onClick={() =>
                          setExpanded((old) =>
                            old.includes(answer.id)
                              ? old.filter((id) => id !== answer.id)
                              : [...old, answer.id],
                          )
                        }
                      >
                        {expanded.includes(answer.id)
                          ? "Show less"
                          : "Show more"}
                      </button>
                    )}
                    {review.rubric.metrics.map((metric) => (
                      <div key={metric.key} className="mt-4 space-y-2">
                        <p className="text-sm text-gray-600">
                          <strong className="text-gray-900">
                            {metric.label}:
                          </strong>{" "}
                          {metric.description}
                        </p>
                        <div
                          className="flex flex-wrap gap-3"
                          role="radiogroup"
                          aria-label={`${answer.label} ${metric.label}`}
                        >
                          {Array.from(
                            { length: review.rubric.scale_max },
                            (_, i) => i + 1,
                          ).map((score) => (
                            <label
                              key={score}
                              className="flex cursor-pointer items-center gap-1 rounded border border-gray-200 px-2 py-1 text-sm"
                            >
                              <input
                                type="radio"
                                disabled={busy || review.status === "submitted"}
                                name={`rating-${answer.id}-${metric.key}`}
                                value={score}
                                checked={
                                  ratings[answer.id]?.[metric.key] === score
                                }
                                onChange={() => {
                                  setRatings((old) => ({
                                    ...old,
                                    [answer.id]: {
                                      ...old[answer.id],
                                      [metric.key]: score,
                                    },
                                  }));
                                  setDirty(true);
                                  setMessage("");
                                }}
                              />
                              {score}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                    <p className="mt-3 text-xs text-gray-500">
                      {review.rubric.scale_max === 5
                        ? "1 Bad · 2 Poor · 3 Fair · 4 Good · 5 Excellent"
                        : "Legacy rubric: 1 Very bad · 10 Excellent"}
                    </p>
                  </fieldset>
                ))}
                {review.status === "submitted" ? (
                  <p className="text-green-700">Submitted · read only</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => save(false)}
                    >
                      Save draft
                    </Button>
                    <Button
                      disabled={
                        busy ||
                        review.answers.some((answer) =>
                          review.rubric.metrics.some(
                            (metric) => !ratings[answer.id]?.[metric.key],
                          ),
                        )
                      }
                      onClick={() => save(true)}
                    >
                      Submit final ratings
                    </Button>
                    {dirty && (
                      <span className="text-sm text-amber-700">
                        Unsaved scores
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </AuthenticatedPage>
  );
}
