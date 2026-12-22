import React from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PageTitle } from "../../components/PageTitle";
import { MAX_LENGTH, MarketingForm, useMarketingPortal } from "../../lib/marketingPortalController";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import { PageMessage } from "../../components/PageMessage";

type TextFieldName = Exclude<keyof MarketingForm, "postType">;

/** One labelled form field: a text, date or multi-line input, required unless told otherwise. */
const Field: React.FC<{
  name: TextFieldName;
  label: string;
  form: MarketingForm;
  setField: (name: TextFieldName, value: string) => void;
  type?: "text" | "date";
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  required?: boolean;
}> = ({
  name,
  label,
  form,
  setField,
  type = "text",
  multiline,
  maxLength,
  placeholder,
  required = true,
}) => {
  const props = {
    id: name,
    maxLength,
    value: form[name],
    placeholder,
    required,
  };
  return (
    <div>
      <label htmlFor={name} className="block mb-4">
        {label}
        {required && <span className="text-red-400">*</span>}
      </label>
      {multiline ? (
        <textarea
          {...props}
          onChange={(e) => setField(name, e.target.value)}
          className="pixel-input w-full min-h-[100px] resize-y"
        />
      ) : (
        <input
          {...props}
          type={type}
          onChange={(e) => setField(name, e.target.value)}
          className="pixel-input w-full"
        />
      )}
    </div>
  );
};

const POST_TYPES = [
  ["event", "Event"],
  ["sponsorship", "Sponsorship"],
] as const;

/**
 * The marketing portal page for submitting marketing requests for events or sponsorship posts.
 * Event & Sponsorship posts have seperate requirements and fields
 * There are some common fields that are shared between the two types of posts
 * @returns The Marketing Portal page
 */
const MarketingPortal: React.FC = () => {
  const { loading, authorized } = useAdminDashboard();
  const { form, setField, showDialog, closeDialog, handleSubmit, isSubmitting } =
    useMarketingPortal();
  const { postType } = form;
  const field = { form, setField };

  if (loading) {
    return <PageMessage title="Marketing Requests">Loading...</PageMessage>;
  }

  if (!authorized) {
    return null;
  }

  return (
    <>
      <Header />
      <div className="px-[8vw] pt-4 sm:pt-6">
        <Link
          to="/admin/dashboard"
          className="font-silkscreen text-sm sm:text-base text-white/80 hover:text-white py-2 touch-manipulation w-fit"
        >
          ← Back to dashboard
        </Link>
      </div>
      <PageTitle
        title="Marketing Requests"
        subtext="Submit a marketing request for an event or sponsorship post. Please fill out the form as early as possible."
        className="mt-[5vh]"
      />
      <div className="flex items-center justify-center mb-8 sm:mb-[10vh] px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full sm:max-w-[90%] md:max-w-[75%] lg:w-[50vw] lg:max-w-[900px]">
          <div className="pixel-panel relative p-6 sm:p-8 md:p-10 lg:px-10 lg:py-12">
            {showDialog ? (
              <div className="flex flex-col items-center justify-center min-h-[320px] sm:min-h-[400px] py-12 gap-6">
                <div className="font-pixelify text-green-400 text-lg sm:text-xl text-center mb-2">
                  Request submitted!
                </div>
                <p className="font-rethink text-gray-300 text-sm text-center max-w-sm">
                  Your marketing request has been received. The marketing team will be notified.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 mt-4">
                  <button
                    type="button"
                    onClick={closeDialog}
                    className="pixel-button min-h-[44px] min-w-[160px] touch-manipulation"
                  >
                    Submit another
                  </button>
                  <Link
                    to="/admin/dashboard"
                    className="pixel-button min-h-[44px] min-w-[160px] touch-manipulation border-white/60 flex items-center justify-center"
                  >
                    Back to dashboard
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {/* Post Type Selection */}
                <div className="mb-8 sm:mb-10">
                  <label className="block mb-4">
                    Is this for an event or sponsorship post?
                    <span className="text-red-400">*</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                    {POST_TYPES.map(([value, label]) => (
                      <label
                        key={value}
                        className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer touch-manipulation transition-colors ${
                          postType === value
                            ? "border-white bg-white/10"
                            : "border-white/40 hover:border-white/60"
                        }`}
                      >
                        <input
                          type="radio"
                          name="postType"
                          value={value}
                          checked={postType === value}
                          onChange={() => setField("postType", value)}
                          className="sr-only"
                          required
                        />
                        <span className="text-sm sm:text-base text-white">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Event Fields */}
                {postType === "event" && (
                  <div className="space-y-8 sm:space-y-10">
                    <Field
                      {...field}
                      name="eventName"
                      label="Name of the Event"
                      maxLength={MAX_LENGTH.name}
                      placeholder="Example: DEVS x SESA Hackathon"
                    />
                    <Field {...field} name="eventDate" label="Date of Event" type="date" />

                    <div>
                      <label htmlFor="eventStartTime" className="block mb-4">
                        Time of Event<span className="text-red-400">*</span>
                      </label>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <input
                          id="eventStartTime"
                          type="time"
                          aria-label="Start time"
                          value={form.eventStartTime}
                          onChange={(e) => setField("eventStartTime", e.target.value)}
                          className="pixel-input w-full sm:flex-1"
                          required
                        />
                        <span className="text-white/70 text-center">to</span>
                        <input
                          id="eventEndTime"
                          type="time"
                          aria-label="End time"
                          value={form.eventEndTime}
                          onChange={(e) => setField("eventEndTime", e.target.value)}
                          className="pixel-input w-full sm:flex-1"
                          required
                        />
                      </div>
                    </div>

                    <Field
                      {...field}
                      name="eventLocation"
                      label="Location of Event"
                      maxLength={MAX_LENGTH.location}
                      placeholder="Example: 201-311 (new arts)"
                    />
                    <Field
                      {...field}
                      name="eventDescription"
                      label="Description of Event"
                      maxLength={MAX_LENGTH.text}
                    />
                  </div>
                )}

                {/* Sponsorship Fields */}
                {postType === "sponsorship" && (
                  <div className="space-y-8 sm:space-y-10">
                    <Field
                      {...field}
                      name="sponsorName"
                      label="Name of the Sponsor"
                      maxLength={MAX_LENGTH.name}
                      placeholder="Example: IMC, Optiver, Visa..."
                    />
                    <Field
                      {...field}
                      name="sponsorshipPostDate"
                      label="Date it needs to be posted by?"
                      type="date"
                    />
                    <Field
                      {...field}
                      name="sponsorshipEventName"
                      label="Name of the Sponsorship Event"
                      maxLength={MAX_LENGTH.name}
                    />
                    <Field
                      {...field}
                      name="sponsorshipLinks"
                      label="Related Hyperlinks"
                      multiline
                      maxLength={MAX_LENGTH.links}
                      placeholder="Links they want us to include on our social media"
                    />
                    <Field
                      {...field}
                      name="sponsorshipDescription"
                      label="Description of the Sponsorship"
                      multiline
                      maxLength={MAX_LENGTH.text}
                    />
                  </div>
                )}

                {/* Common Fields */}
                {postType && (
                  <div className="space-y-8 sm:space-y-10 mt-8 sm:mt-10">
                    <Field
                      {...field}
                      name="marketingDescription"
                      label="Description/Purpose of Marketing"
                      multiline
                      maxLength={MAX_LENGTH.text}
                      required={false}
                    />
                    <Field
                      {...field}
                      name="preWrittenCaptions"
                      label="Pre written captions by sponsors : (if any)"
                      multiline
                      maxLength={MAX_LENGTH.text}
                      required={false}
                    />
                  </div>
                )}

                <div className="flex justify-start mt-6 sm:mt-8">
                  <button
                    type="submit"
                    disabled={!postType || isSubmitting}
                    className="pixel-button min-h-[44px] min-w-[120px] touch-manipulation"
                  >
                    {isSubmitting ? "Submitting..." : "Submit"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default MarketingPortal;
