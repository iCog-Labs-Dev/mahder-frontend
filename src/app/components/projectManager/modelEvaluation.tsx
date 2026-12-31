"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  EvaluationImport,
  EvaluationResults,
  evaluationError,
  useEvaluationApi,
} from "@/lib/hooks/useModelEvaluation";

export default function ModelEvaluation({
  taskId,
  onViewSubmissions,
}: {
  taskId: string;
  onViewSubmissions: () => void;
}) {
  const { request, download, ready, userId } = useEvaluationApi(taskId);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<EvaluationImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [importMore, setImportMore] = useState(false);
  const results = useQuery({
    queryKey: ["model-evaluation-results", taskId, userId],
    queryFn: () => request<EvaluationResults>("results"),
    enabled: ready,
    staleTime: 0,
    retry: false,
  });
  const hasQuestions = !!results.data?.questions;
  const showUpload = !hasQuestions || importMore;

  const upload = async (previewOnly: boolean) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    const data = new FormData();
    data.append("file", file);
    try {
      const response = await request<EvaluationImport>(
        `import?preview=${previewOnly}`,
        "post",
        data,
      );
      if (previewOnly) setPreview(response);
      else {
        setMessage(
          `Imported ${response.added} questions. Skipped ${response.skipped} identical questions.`,
        );
        setPreview(null);
        setFile(null);
        setImportMore(false);
        await results.refetch();
      }
    } catch (cause) {
      setError(evaluationError(cause));
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const exportResults = async (format: "xlsx" | "csv") => {
    setBusy(true);
    setError("");
    try {
      await download(format);
    } catch (cause) {
      setError(evaluationError(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6 py-4">
      <div className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-lg font-semibold">Import model answers</h3>
        <p className="text-sm text-gray-600">
          Upload a CSV or Excel (.xlsx) file with one question and all its
          answers per row. Use these columns in order:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-gray-600">
          <li>
            <b>question_id</b> - the question number: <strong>1, 2, 3…</strong>{" "}
            Use a unique positive whole number for each question.
          </li>
          <li>
            <b>question</b> - the complete original question or prompt.
          </li>
          <li>
            <b>model:Name/version</b> - the original answer from that model. For
            example, <code>model:Model A/v1</code>. Add one answer column per
            model, with at least two models.
          </li>
        </ul>
        <p className="text-sm text-gray-600">
          Replace the template model names with your actual model names/versions
          and fill every answer cell. Keep the same model headers for later
          imports.
        </p>
        <p className="text-sm text-gray-600">
          Imports add questions; existing content stays fixed. Up to 20 MB and
          10,000 questions per file.
        </p>
        <div className="flex flex-wrap gap-4">
          <a
            className="inline-block text-sm text-primary underline"
            href="/templates/model-evaluation.csv"
            download
          >
            Download CSV template
          </a>
          <a
            className="inline-block text-sm text-primary underline"
            href="/templates/model-evaluation.xlsx"
            download
          >
            Download Excel template
          </a>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <label className="block text-sm font-medium">
            Answers file
            {showUpload && (
              <input
                className="mt-2 block w-full"
                type="file"
                accept=".csv,.xlsx"
                disabled={busy}
                onChange={(event) => {
                  setFile(event.target.files?.[0] || null);
                  setPreview(null);
                  setError("");
                  setMessage("");
                }}
              />
            )}
          </label>
          {hasQuestions && (
            <>
              <Button variant="outline" onClick={onViewSubmissions}>
                View Submissions
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setImportMore(!importMore);
                  setFile(null);
                  setPreview(null);
                  setError("");
                }}
              >
                {importMore
                  ? "Cancel import"
                  : "Import more questions & answers"}
              </Button>
            </>
          )}
        </div>
        {hasQuestions && (
          <p className="text-sm text-gray-600">
            {results.data?.questions} questions imported. Use new question IDs
            when adding more.
          </p>
        )}
        {showUpload && (
          <Button
            disabled={!file || busy || !ready}
            onClick={() => upload(true)}
          >
            Preview import
          </Button>
        )}
        {preview && (
          <div className="space-y-3 rounded border border-blue-100 bg-blue-50 p-4">
            <p>
              {preview.rows} rows · {preview.added} new · {preview.skipped}{" "}
              identical
            </p>
            <p className="text-sm">Models: {preview.models.join(" · ")}</p>
            {preview.sample.map((row) => (
              <details key={row.question_id} className="text-sm">
                <summary className="cursor-pointer">
                  {row.question_id}: {row.question.slice(0, 160)}
                </summary>
                <p className="whitespace-pre-wrap my-2">{row.question}</p>
                {row.answers.map((answer, i) => (
                  <p key={i} className="whitespace-pre-wrap my-2">
                    <strong>{preview.models[i]}</strong>: {answer.slice(0, 400)}
                    {answer.length > 400 ? "…" : ""}
                  </p>
                ))}
              </details>
            ))}
            <Button disabled={busy} onClick={() => upload(false)}>
              Import {preview.added} new questions
            </Button>
          </div>
        )}
        {message && (
          <p role="status" className="text-sm text-green-700">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Evaluation results</h3>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => results.refetch()}
            >
              Refresh
            </Button>
            <Button
              disabled={busy || !results.data?.submitted_reviews}
              onClick={() => exportResults("xlsx")}
            >
              Export Excel
            </Button>
            <Button
              variant="outline"
              disabled={busy || !results.data?.submitted_reviews}
              onClick={() => exportResults("csv")}
            >
              Export CSV
            </Button>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          Add Evaluators (contributors and/or reviewers) in Users tab. then they
          can access the questions and can submit ratings.
        </p>
        <p className="text-xs text-gray-500">
          CSV preserves full-length text. Use it for questions or answers that
          exceed Excel’s cell capacity.
        </p>
        {results.isPending ? (
          <p>Loading results…</p>
        ) : results.error ? (
          <p role="alert" className="text-red-700">
            {evaluationError(results.error)}
          </p>
        ) : (
          results.data && (
            <>
              <div className="flex flex-wrap gap-6 text-sm">
                <span>
                  <strong>{results.data.questions}</strong> questions
                </span>
                <span>
                  <strong>{results.data.active_evaluators}</strong> active
                  evaluators
                </span>
                <span>
                  <strong>{results.data.submitted_reviews}</strong> submitted
                  reviews
                </span>
                <span>
                  <strong>{results.data.expected_reviews}</strong> expected with
                  current evaluators
                </span>
                <span>
                  <strong>
                    {results.data.independently_reviewed_questions}/
                    {results.data.questions}
                  </strong>{" "}
                  questions with 2+ reviews
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Scores use 1-{results.data.rubric.scale_max} for each selected
                metric.
              </p>
              <div className="text-sm space-y-2">
                <h4 className="font-semibold">Task rubric</h4>
                <ul className="list-disc pl-5">
                  {results.data.rubric.metrics.map((metric) => (
                    <li key={metric.key}>
                      <strong>{metric.label}:</strong> {metric.description}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b">
                      <th className="p-2">Model / version</th>
                      <th className="p-2">Metric</th>
                      <th className="p-2">Average</th>
                      <th className="p-2">Total score</th>
                      <th className="p-2">Ratings</th>
                      <th className="p-2">Score: count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.data.models.flatMap((model) =>
                      model.metrics.map((metric, index) => (
                        <tr
                          key={`${model.name}-${metric.key}`}
                          className="border-b"
                        >
                          {index === 0 && (
                            <td
                              rowSpan={model.metrics.length}
                              className="p-2 font-medium text-center align-middle"
                            >
                              {model.name}
                            </td>
                          )}
                          <td className="p-2">{metric.label}</td>
                          <td className="p-2">{metric.average_score ?? "—"}</td>
                          <td className="p-2">{metric.total_score}</td>
                          <td className="p-2">{metric.rating_count}</td>
                          <td className="p-2 text-xs">
                            {metric.distribution
                              .map(({ score, count }) => `${score}: ${count}`)
                              .join(" · ")}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>
    </section>
  );
}
