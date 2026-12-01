import { Award, CheckCircle2, FileCheck2, Lock } from "lucide-react";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import type { DerivedMentorStatus } from "@/domains/auth/shared/api/policyEngine";
import type {
  CourseEnrollmentRow,
  LearnerProgressRow,
} from "@/domains/community/shared/api/SocialWorksService";

interface OwnerMyLearningPanelProps {
  enrollments: readonly CourseEnrollmentRow[];
  learnerProgress: readonly LearnerProgressRow[];
  mentorStatus: DerivedMentorStatus | null;
  localMasteredCount?: number;
  onOpenEditor: () => void;
}

/**
 * Owner-only Tab 4 (`My Learning`): renders private `course_enrollments` and
 * evidence-gated `learner_progress` (`artifact_work_id` + `verification_source`)
 * separately from Author `Courses Taught`, with read-only derived Mentor standing.
 */
export function OwnerMyLearningPanel({
  enrollments,
  learnerProgress,
  mentorStatus,
  localMasteredCount = 0,
  onOpenEditor,
}: OwnerMyLearningPanelProps) {
  const { t } = useTranslation();

  return (
    <section
      data-testid="owner-my-learning-panel"
      className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-foreground">
              {t("profile.myLearning.title")}
            </h2>
            <HelpHint topic="evidence-mastery" />
          </div>
          <p className="text-xs text-muted-foreground">{t("profile.myLearning.subtitle")}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {mentorStatus?.isMentor && (
            <Badge
              variant="info"
              data-testid="mentor-derived-badge"
              className="sidra-text-2xs gap-1"
            >
              <Award className="h-3 w-3" /> {t("profile.myLearning.mentorBadge")}
            </Badge>
          )}
          <Badge variant="outline" className="sidra-text-2xs gap-1">
            <Lock className="h-3 w-3" /> {t("profile.myLearning.privateBadge")}
          </Badge>
        </div>
      </div>

      {/* Course Enrollments (Active / Parked / Completed) */}
      <div className="space-y-2">
        <h3 className="sidra-text-xs font-semibold text-foreground">
          {t("profile.myLearning.enrollmentsHeading")} ({enrollments.length})
        </h3>
        {enrollments.length === 0 ? (
          <p className="text-xs text-muted-foreground rounded-xl border border-dashed border-border p-4 bg-muted/20">
            {t("profile.myLearning.emptyEnrollments")}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {enrollments.map((enr) => (
              <div
                key={enr.id}
                data-enrollment-id={enr.id}
                className="rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono text-foreground truncate">
                    {enr.course_work_id}
                  </p>
                  <p className="sidra-text-2xs text-muted-foreground">
                    {new Date(enr.last_active_at).toLocaleDateString()}
                  </p>
                </div>
                <Badge
                  variant={
                    enr.slot_status === "completed"
                      ? "success"
                      : enr.slot_status === "active"
                        ? "info"
                        : "secondary"
                  }
                  className="sidra-text-2xs shrink-0"
                >
                  {t(`profile.myLearning.slot.${enr.slot_status}`)}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Evidence-Gated Learner Progress */}
      {learnerProgress.length > 0 && (
        <div className="space-y-2">
          <h3 className="sidra-text-xs font-semibold text-foreground">
            {t("profile.myLearning.evidenceHeading")} ({learnerProgress.length})
          </h3>
          <div className="space-y-2">
            {learnerProgress.map((item) => (
              <div
                key={item.id}
                data-learner-progress-id={item.id}
                className="rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-foreground truncate">
                    {item.unit_slug}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap sidra-text-2xs text-muted-foreground">
                    {item.artifact_work_id && (
                      <span className="inline-flex items-center gap-1 font-mono text-primary">
                        <FileCheck2 className="h-3 w-3" /> {item.artifact_work_id}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      {item.verification_source === "instructor_verified"
                        ? t("profile.myLearning.verification.instructor")
                        : t("profile.myLearning.verification.self")}
                    </span>
                  </div>
                </div>
                <Badge
                  variant={item.mastery_tier === "applied" ? "success" : "secondary"}
                  className="sidra-text-2xs shrink-0"
                >
                  {t(`profile.myLearning.tier.${item.mastery_tier}`)}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {localMasteredCount > 0 && (
        <p className="sidra-text-2xs text-muted-foreground">
          {t("profile.myLearning.localFallbackCount", { count: localMasteredCount })}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onOpenEditor}>
          Buka Study di Editor
        </Button>
      </div>
    </section>
  );
}
