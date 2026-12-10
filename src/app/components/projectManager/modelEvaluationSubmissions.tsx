"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  EvaluationEvaluator,
  EvaluationSubmission,
  EvaluationSubmissions,
  evaluationError,
  useEvaluationApi,
} from "@/lib/hooks/useModelEvaluation";

function evaluatorName(evaluator: EvaluationEvaluator) {
  return (
    [evaluator.first_name, evaluator.last_name].filter(Boolean).join(" ") ||
    "Unnamed evaluator"
  );
}

export default function ModelEvaluationSubmissions({
  taskId,
}: {
  taskId: string;
}) {
  const { request, ready, userId } = useEvaluationApi(taskId);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<{
    qid: number;
    evaluatorId: string;
  } | null>(null);
  const submissions = useQuery({
    queryKey: ["model-evaluation-submissions", taskId, userId, page],
    queryFn: () => request<EvaluationSubmissions>(`submissions?page=${page}`),
    enabled: ready,
    staleTime: 0,
    retry: false,
  });
  const detail = useQuery({
    queryKey: [
      "model-evaluation-submission",
      taskId,
      userId,
      selected?.qid,
      selected?.evaluatorId,
    ],
    queryFn: () =>
      request<EvaluationSubmission>(
        `submissions/${selected?.qid}/${selected?.evaluatorId}`,
      ),
    enabled: ready && !!selected,
    staleTime: 0,
    retry: false,
  });
  const data = submissions.data;

  return (
    <section className="space-y-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Submissions</h3>
          <p className="text-sm text-gray-600">
            Final ratings by question and evaluator. Unfinished drafts count as
            Pending.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={submissions.isFetching}
          onClick={() => submissions.refetch()}
        >
          Refresh
        </Button>
      </div>
      {submissions.isPending ? (
        <p>Loading submissions…</p>
      ) : submissions.error ? (
        <p role="alert" className="text-red-700">
          {evaluationError(submissions.error)}
        </p>
      ) : !data?.total ? (
        <p>No questions imported yet.</p>
      ) : (
        <>
          {!data.evaluators.length && (
            <p className="text-sm text-gray-600">
              Add contributors or reviewers in Users to see their submission
              status.
            </p>
          )}
          <div className="overflow-x-auto rounded border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Question submissions by evaluator
              </caption>
              <thead>
                <tr className="border-b bg-gray-50">
                  <th scope="col" className="p-3 whitespace-nowrap">
                    Question ID
                  </th>
                  <th scope="col" className="p-3 min-w-64">
                    Question
                  </th>
                  {data.evaluators.map((evaluator, index) => (
                    <th scope="col" key={evaluator.id} className="p-3 min-w-48">
                      <span className="block">{evaluatorName(evaluator)}</span>
                      <span className="block text-xs font-normal text-gray-500">
                        Evaluator – {index + 1}
                        {!evaluator.active && " · Inactive"}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.result.map((question) => (
                  <tr key={question.qid} className="border-b align-top">
                    <th scope="row" className="p-3 font-medium">
                      {question.question_id}
                    </th>
                    <td className="p-3 max-w-md break-words">
                      {question.question}
                      {question.question.length >= 160 && "…"}
                    </td>
                    {data.evaluators.map((evaluator) => {
                      const submitted =
                        question.submitted_evaluator_ids.includes(evaluator.id);
                      return (
                        <td key={evaluator.id} className="p-3">
                          <div className="flex items-center gap-3 whitespace-nowrap">
                            <span
                              className={
                                submitted ? "text-green-700" : "text-gray-500"
                              }
                            >
                              {submitted ? "Submitted" : "Pending"}
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`View question ${question.question_id}, ${evaluatorName(evaluator)}`}
                              onClick={() =>
                                setSelected({
                                  qid: question.qid,
                                  evaluatorId: evaluator.id,
                                })
                              }
                            >
                              View
                            </Button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Button
              variant="outline"
              disabled={submissions.isFetching || page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span>
              {page} / {data.totalPages || 1} · {data.total} questions
            </span>
            <Button
              variant="outline"
              disabled={submissions.isFetching || page >= data.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submission details</DialogTitle>
            <DialogDescription>
              Read-only model answers and final evaluator ratings.
            </DialogDescription>
          </DialogHeader>
          {detail.isFetching ? (
            <p>Loading submission…</p>
          ) : detail.error ? (
            <p role="alert" className="text-red-700">
              {evaluationError(detail.error)}
            </p>
          ) : (
            detail.data && (
              <div className="min-w-0 space-y-5">
                <div className="space-y-2">
                  <p className="font-semibold">
                    {evaluatorName(detail.data.evaluator)} ·{" "}
                    {detail.data.status === "submitted"
                      ? "Submitted"
                      : "Pending"}
                  </p>
                  {detail.data.submitted_at && (
                    <p className="text-sm text-gray-500">
                      Submitted:{" "}
                      {new Date(detail.data.submitted_at).toLocaleString()}
                    </p>
                  )}
                  <h4 className="font-semibold">
                    Question {detail.data.question_id}
                  </h4>
                  <p className="whitespace-pre-wrap break-words">
                    {detail.data.question}
                  </p>
                  {detail.data.status === "pending" && (
                    <p className="text-sm text-gray-500">
                      No final ratings submitted yet.
                    </p>
                  )}
                </div>
                {detail.data.answers.map((answer) => (
                  <div
                    key={answer.model}
                    className="min-w-0 space-y-3 rounded border border-gray-200 p-4"
                  >
                    <h4 className="font-semibold break-words">
                      {answer.model}
                    </h4>
                    <p className="whitespace-pre-wrap break-words">
                      {answer.text}
                    </p>
                    <dl className="space-y-2 text-sm">
                      {detail.data!.rubric.metrics.map((metric) => (
                        <div key={metric.key}>
                          <dt>
                            <strong>{metric.label}:</strong>{" "}
                            {metric.description}
                          </dt>
                          <dd className="mt-1 font-medium">
                            {answer.ratings?.[metric.key] !== undefined
                              ? `${answer.ratings[metric.key]} / ${detail.data!.rubric.scale_max}`
                              : "No submitted rating"}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
