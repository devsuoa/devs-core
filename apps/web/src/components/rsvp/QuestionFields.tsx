import React from "react";
import { RSVPQuestion } from "../../lib/eventRsvpTypes";
import { RSVPAnswers } from "../../lib/eventsRSVPController";

/** The event's own RSVP questions. The API checks the answers again. */
export const QuestionFields: React.FC<{
  rsvpQuestions: RSVPQuestion[];
  answers: RSVPAnswers;
  setAnswers: React.Dispatch<React.SetStateAction<RSVPAnswers>>;
  loading: boolean;
}> = ({ rsvpQuestions, answers, setAnswers, loading }) => (
  <div className="mt-2 text-left">
    <h3 className="font-rethink text-white text-xs sm:text-sm mb-4 tracking-wide">
      Additional questions
    </h3>
    <div className="flex flex-col gap-4">
      {rsvpQuestions.map((question) => (
        <div key={question.id}>
          <label className="font-rethink block mb-2">
            {question.prompt}
            {question.required ? <span className="text-red-400">*</span> : null}
          </label>
          {question.type === "text" ? (
            <input
              className="pixel-input w-full font-rethink"
              value={typeof answers[question.id] === "string" ? answers[question.id] : ""}
              onChange={(e) =>
                setAnswers((prev) => ({
                  ...prev,
                  [question.id]: e.target.value,
                }))
              }
            />
          ) : (
            <div className="flex flex-col gap-2">
              {question.options.map((option) => {
                const currentAnswer = answers[question.id];
                const currentMulti = Array.isArray(currentAnswer) ? currentAnswer : [];
                const checked =
                  question.type === "single_select"
                    ? currentAnswer === option
                    : currentMulti.includes(option);
                const inputId = `${question.id}-${option}`;

                return (
                  <label
                    key={inputId}
                    htmlFor={inputId}
                    className={`font-rethink text-xs tracking-wide flex items-center gap-3 rounded-md border-2 px-3 py-2 transition cursor-pointer ${
                      checked
                        ? "border-white bg-white/12 text-white"
                        : "border-white/40 bg-transparent text-white/85 hover:border-white/70"
                    } ${loading ? "pointer-events-none opacity-60" : ""}`}
                  >
                    <input
                      id={inputId}
                      type={question.type === "single_select" ? "radio" : "checkbox"}
                      name={question.id}
                      checked={checked}
                      className="sr-only"
                      disabled={loading}
                      onChange={(e) => {
                        if (question.type === "single_select") {
                          setAnswers((prev) => ({
                            ...prev,
                            [question.id]: option,
                          }));
                          return;
                        }

                        setAnswers((prev) => {
                          const existing = Array.isArray(prev[question.id])
                            ? (prev[question.id] as string[])
                            : [];
                          if (e.target.checked) {
                            return {
                              ...prev,
                              [question.id]: [...existing, option],
                            };
                          }
                          return {
                            ...prev,
                            [question.id]: existing.filter((item) => item !== option),
                          };
                        });
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-5 w-5 items-center justify-center border-2 ${
                        question.type === "single_select" ? "rounded-full" : "rounded-sm"
                      } ${checked ? "border-white bg-white text-black" : "border-white/60 bg-transparent"}`}
                    >
                      {checked ? (question.type === "single_select" ? "•" : "✓") : ""}
                    </span>
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  </div>
);
