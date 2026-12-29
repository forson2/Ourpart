// The website's pages drawn from the newer website designs (learner, teacher and admin), in the browser, from the
// same data as the app. Each page draws its own frame (ldash.ts, lframe.ts, tframe.ts, aframe.ts).
import { pauseBanner, renderPausedWeb, renderSwitchWeb } from "./lextra";
import { adminFrame } from "./aframe";
import { parentFrame } from "./pframe";
import { renderHelpWeb, renderNotificationsWeb, renderProfileWeb, renderSearchWeb, renderSettingsWeb } from "./laccount";
import { renderPlansWeb, renderTeachersWeb } from "./lteachers";
import { renderTeacherLessonsWeb } from "./tlessons";
import { renderTeacherLiveWeb } from "./tlive";
import { renderTeacherProgressWeb } from "./tprogress";
import { renderTeacherRankingsWeb } from "./trank";
import { renderTeacherProfileWeb } from "./tprofile";
import { renderTeacherNotificationsWeb, renderTeacherSearchWeb, renderTeacherSettingsWeb, renderTeacherSupportWeb } from "./taccount";
import { renderStrategiesWeb } from "./lstrategies";
import { renderActivitiesWeb } from "./lactivities";
import { renderResourcesWeb } from "./lresources";
import { renderCareerWeb } from "./lcareer";
import { renderLiveWeb } from "./llive";
import { startMotion } from "./motion";
import { startTheme } from "./theme";
import { renderAdminMessagesWeb, renderMessagesWeb, renderParentMessagesWeb, renderTeacherMessagesWeb } from "./lmessages";
import { renderParentChildrenWeb, renderParentControlsWeb, renderParentDashboardWeb, renderParentGoalsWeb, renderParentLinkWeb, renderParentProgressWeb, renderParentSettingsWeb, renderParentSupportWeb, renderParentTeachersWeb } from "./ppages";
import { renderAdminActivityWeb, renderAdminAnnouncementsWeb, renderAdminLiveWeb, renderAdminPlannerWeb, renderAdminResourcesWeb, renderAdminReviewsWeb, renderAdminSettingsWeb } from "./apages2";
import { renderScheduleWeb, renderTeacherScheduleWeb } from "./lschedule";
import { boot, type Shell } from "./api";
import { renderAdminOverviewWeb, renderAdminPaymentsWeb, renderAdminSupportWeb, renderAdminUsersWeb } from "./apages";
import { renderCoursesWeb } from "./lcourses";
import { renderLearnerDashboard } from "./ldash";
import { renderAchievementsWeb, renderGoalsWeb, renderLeaderboardWeb, renderPointsWeb, renderProgressWeb } from "./lpages";
import { renderTeacherDashboardWeb } from "./tdash";
import { renderTeacherRequestsWeb } from "./treq";

const DESIGNED: Record<string, (root: HTMLElement, s: Shell) => Promise<void>> = {
  dashboard: renderLearnerDashboard,
  courses: (root: HTMLElement, sh: Shell) => { const q = new URLSearchParams(location.search); return q.get("tab") === "activities" || q.get("game") ? renderActivitiesWeb(root, sh) : renderCoursesWeb(root, sh); },
  resourses: renderResourcesWeb,
  strategies: renderStrategiesWeb,
  teachers: renderTeachersWeb,
  plans: renderPlansWeb,
  profile: renderProfileWeb,
  settings: renderSettingsWeb,
  support: renderHelpWeb,
  notifications: renderNotificationsWeb,
  "admin-notifications": (root: HTMLElement, s: Shell) => renderNotificationsWeb(root, s, adminFrame),
  "parent-notifications": (root: HTMLElement, s: Shell) => renderNotificationsWeb(root, s, parentFrame),
  search: renderSearchWeb,
  "teacher-schedule": renderTeacherScheduleWeb,
  paused: (root: HTMLElement) => renderPausedWeb(root),
  "switch-account": (root: HTMLElement) => renderSwitchWeb(root),
  progres: renderProgressWeb,
  goals: renderGoalsWeb,
  schedule: renderScheduleWeb,
  messages: renderMessagesWeb,
  live: renderLiveWeb,
  careerD: renderCareerWeb,
  leaderboard: renderLeaderboardWeb,
  points: renderPointsWeb,
  achievements: renderAchievementsWeb,
  "teacher-dashboard": renderTeacherDashboardWeb,
  "teacher-requests": renderTeacherRequestsWeb,
  "teacher-parent": renderTeacherLessonsWeb,
  "teacher-live": renderTeacherLiveWeb,
  "teacher-messages": renderTeacherMessagesWeb,
  "teacher-progress": renderTeacherProgressWeb,
  "teacher-rankings": renderTeacherRankingsWeb,
  "teacher-profile": renderTeacherProfileWeb,
  "teacher-settings": renderTeacherSettingsWeb,
  "teacher-support": renderTeacherSupportWeb,
  "teacher-notifications": renderTeacherNotificationsWeb,
  "teacher-search": renderTeacherSearchWeb,
  "admin-dashboard": renderAdminOverviewWeb,
  "admin-users": renderAdminUsersWeb,
  "admin-payments": renderAdminPaymentsWeb,
  admin_support: renderAdminSupportWeb,
  admin_messages: renderAdminMessagesWeb,
  "admin-activity": renderAdminActivityWeb,
  "admin-live": renderAdminLiveWeb,
  "admin-planner": renderAdminPlannerWeb,
  admin_resources: renderAdminResourcesWeb,
  "admin-reviews": renderAdminReviewsWeb,
  "admin-announcements": renderAdminAnnouncementsWeb,
  "admin-settings": renderAdminSettingsWeb,
  "parent-dashboard": renderParentDashboardWeb,
  "parent-children": renderParentChildrenWeb,
  "parent-message": renderParentMessagesWeb,
  "parent-progress": renderParentProgressWeb,
  "parent-teacher": renderParentTeachersWeb,
  "parent-goals": renderParentGoalsWeb,
  "parent-controls": renderParentControlsWeb,
  "parent-link": renderParentLinkWeb,
  "parent-settings": renderParentSettingsWeb,
  "parent-support": renderParentSupportWeb,
};

function start() {
  const s = boot();
  const root = document.getElementById("kwRoot");
  const own = DESIGNED[root?.dataset.page ?? ""];
  if (!root || !own) return;
  startTheme(s.email);
  startMotion(root);
  own(root, s).then(() => { if (s.role === "student" && !["paused", "switch-account"].includes(root.dataset.page || "")) void pauseBanner(); }).catch((e) => {
    document.getElementById("main")?.insertAdjacentHTML("beforeend", `<p role="alert" class="err" style="margin-top:12px">Couldn't load this page. ${String(e?.message ?? "")} Refresh to try again.</p>`);
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
