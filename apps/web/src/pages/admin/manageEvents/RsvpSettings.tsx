import React from "react";
import { EventFormData } from "../../../lib/manageEventsController";
import { RSVPQuestion, RSVPQuestionType } from "../../../lib/eventRsvpTypes";

const createNewQuestion = (): RSVPQuestion => ({
  id: crypto.randomUUID(),
  prompt: "",
  type: "text",
  required: false,
  options: [],
});

/** An event's RSVP settings: group RSVPs, payment and the event's own questions. */
export const RsvpSettings: React.FC<{
  formData: EventFormData;
  setFormData: React.Dispatch<React.SetStateAction<EventFormData>>;
}> = ({ formData, setFormData }) => (
  <div className="pixel-panel p-4 sm:p-5 flex flex-col gap-4">
    <h3 className="font-sans font-semibold text-white text-sm sm:text-base">RSVP Settings</h3>

    <div>
      <label className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
        Max attendees (optional)
      </label>
      <input
        type="number"
        min={1}
        className="pixel-input w-full"
        placeholder="Leave blank for unlimited"
        value={formData.max_attendees ?? ""}
        onChange={(e) =>
          setFormData({
            ...formData,
            max_attendees: e.target.value === "" ? null : Number(e.target.value),
          })
        }
      />
    </div>

    <div className="flex items-center gap-2">
      <input
        id="group-rsvp-toggle"
        type="checkbox"
        checked={formData.group_rsvp_enabled}
        onChange={(e) =>
          setFormData({
            ...formData,
            group_rsvp_enabled: e.target.checked,
            group_rsvp_max_emails: e.target.checked ? formData.group_rsvp_max_emails : null,
          })
        }
      />
      <label htmlFor="group-rsvp-toggle" className="font-sans text-xs sm:text-sm text-white/90">
        Enable group RSVP
      </label>
    </div>

    {formData.group_rsvp_enabled && (
      <>
        <div>
          <label className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
            Max people per group (including the leader)
          </label>
          <input
            type="number"
            min={2}
            className="pixel-input w-full"
            placeholder="e.g. 5"
            value={formData.group_rsvp_max_emails ?? ""}
            onChange={(e) =>
              setFormData({
                ...formData,
                group_rsvp_max_emails: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </div>
      </>
    )}

    <div className="flex items-center gap-2">
      <input
        id="payment-toggle"
        type="checkbox"
        checked={formData.payment_enabled}
        onChange={(e) =>
          setFormData({
            ...formData,
            payment_enabled: e.target.checked,
            charge_amount: e.target.checked ? formData.charge_amount : null,
            bank_transfer_enabled: e.target.checked ? formData.bank_transfer_enabled : false,
          })
        }
      />
      <label htmlFor="payment-toggle" className="font-sans text-xs sm:text-sm text-white/90">
        Enable payment
      </label>
    </div>

    {formData.payment_enabled && (
      <>
        <div>
          <label className="font-sans block mb-2 text-xs sm:text-sm text-white/80">
            Charge amount per person (NZD)
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            className="pixel-input w-full"
            placeholder="e.g. 15.00"
            value={formData.charge_amount ?? ""}
            onChange={(e) =>
              setFormData({
                ...formData,
                charge_amount: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            id="bank-transfer-toggle"
            type="checkbox"
            checked={formData.bank_transfer_enabled}
            onChange={(e) =>
              setFormData({
                ...formData,
                bank_transfer_enabled: e.target.checked,
              })
            }
          />
          <label
            htmlFor="bank-transfer-toggle"
            className="font-sans text-xs sm:text-sm text-white/90"
          >
            Offer bank transfer
          </label>
        </div>
      </>
    )}

    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="font-sans text-white text-xs sm:text-sm">Additional RSVP questions</p>
        <button
          type="button"
          className="pixel-button text-xs px-3 py-2"
          onClick={() =>
            setFormData((prev) => ({
              ...prev,
              rsvp_questions: [...prev.rsvp_questions, createNewQuestion()],
            }))
          }
        >
          Add question
        </button>
      </div>

      {formData.rsvp_questions.length > 0 && (
        <div className="flex flex-col gap-4 mt-3">
          {formData.rsvp_questions.map((question) => (
            <div key={question.id} className="rounded border border-white/20 p-3">
              <div className="flex flex-col sm:flex-row gap-3 mb-3">
                <input
                  className="pixel-input w-full"
                  placeholder="Question prompt"
                  value={question.prompt}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      rsvp_questions: prev.rsvp_questions.map((item) =>
                        item.id === question.id ? { ...item, prompt: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <select
                  className="pixel-input w-full sm:w-[220px]"
                  value={question.type}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      rsvp_questions: prev.rsvp_questions.map((item) => {
                        if (item.id !== question.id) return item;
                        const nextType = e.target.value as RSVPQuestionType;
                        return {
                          ...item,
                          type: nextType,
                          options:
                            nextType === "text" ? [] : item.options.length ? item.options : [""],
                        };
                      }),
                    }))
                  }
                >
                  <option value="text">Short text</option>
                  <option value="single_select">Single select</option>
                  <option value="multi_select">Multi select</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-4 mb-3">
                <label className="font-sans text-xs flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={question.required}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        rsvp_questions: prev.rsvp_questions.map((item) =>
                          item.id === question.id
                            ? {
                                ...item,
                                required: e.target.checked,
                              }
                            : item,
                        ),
                      }))
                    }
                  />
                  Required
                </label>

                <button
                  type="button"
                  className="pixel-button text-xs px-3 py-2 text-red-400! hover:text-red-300!"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      rsvp_questions: prev.rsvp_questions.filter((item) => item.id !== question.id),
                    }))
                  }
                >
                  Remove
                </button>
              </div>

              {question.type !== "text" && (
                <div className="flex flex-col gap-2">
                  {question.options.map((option, optionIndex) => (
                    <div
                      key={`${question.id}-option-${optionIndex}`}
                      className="flex items-center gap-2"
                    >
                      <input
                        className="pixel-input w-full"
                        placeholder={`Option ${optionIndex + 1}`}
                        value={option}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            rsvp_questions: prev.rsvp_questions.map((item) => {
                              if (item.id !== question.id) return item;
                              const options = [...item.options];
                              options[optionIndex] = e.target.value;
                              return { ...item, options };
                            }),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="pixel-button text-xs px-3 py-2"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            rsvp_questions: prev.rsvp_questions.map((item) => {
                              if (item.id !== question.id) return item;
                              return {
                                ...item,
                                options:
                                  item.options.length <= 1
                                    ? [""]
                                    : item.options.filter((_, idx) => idx !== optionIndex),
                              };
                            }),
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="pixel-button text-xs px-3 py-2 w-fit"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        rsvp_questions: prev.rsvp_questions.map((item) =>
                          item.id === question.id
                            ? {
                                ...item,
                                options: [...item.options, ""],
                              }
                            : item,
                        ),
                      }))
                    }
                  >
                    Add option
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);
