/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as academyLimits from "../academyLimits.js";
import type * as academyStudents from "../academyStudents.js";
import type * as appReview from "../appReview.js";
import type * as attendance from "../attendance.js";
import type * as billing from "../billing.js";
import type * as classSessions from "../classSessions.js";
import type * as classes from "../classes.js";
import type * as crons from "../crons.js";
import type * as enrollments from "../enrollments.js";
import type * as graduations from "../graduations.js";
import type * as gyms from "../gyms.js";
import type * as http from "../http.js";
import type * as images from "../images.js";
import type * as lib_academyLimits from "../lib/academyLimits.js";
import type * as lib_academyStudents from "../lib/academyStudents.js";
import type * as lib_accountInvitations from "../lib/accountInvitations.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_ibjjfGraduation from "../lib/ibjjfGraduation.js";
import type * as lib_imageValidation from "../lib/imageValidation.js";
import type * as lib_photoModeration from "../lib/photoModeration.js";
import type * as lib_portalBilling from "../lib/portalBilling.js";
import type * as lib_privacy from "../lib/privacy.js";
import type * as lib_requestBody from "../lib/requestBody.js";
import type * as lib_stripeApi from "../lib/stripeApi.js";
import type * as lib_studentGraduation from "../lib/studentGraduation.js";
import type * as lib_studentPhotos from "../lib/studentPhotos.js";
import type * as lib_studentPlans from "../lib/studentPlans.js";
import type * as lib_validators from "../lib/validators.js";
import type * as monthlyReminderEmails from "../monthlyReminderEmails.js";
import type * as monthlyReminders from "../monthlyReminders.js";
import type * as onboarding from "../onboarding.js";
import type * as photoReports from "../photoReports.js";
import type * as privacy from "../privacy.js";
import type * as privacyEmails from "../privacyEmails.js";
import type * as provisioning from "../provisioning.js";
import type * as seeds from "../seeds.js";
import type * as stripe from "../stripe.js";
import type * as studentPhotos from "../studentPhotos.js";
import type * as studentPlans from "../studentPlans.js";
import type * as studentPortal from "../studentPortal.js";
import type * as students from "../students.js";
import type * as teachers from "../teachers.js";
import type * as teams from "../teams.js";
import type * as unities from "../unities.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  academyLimits: typeof academyLimits;
  academyStudents: typeof academyStudents;
  appReview: typeof appReview;
  attendance: typeof attendance;
  billing: typeof billing;
  classSessions: typeof classSessions;
  classes: typeof classes;
  crons: typeof crons;
  enrollments: typeof enrollments;
  graduations: typeof graduations;
  gyms: typeof gyms;
  http: typeof http;
  images: typeof images;
  "lib/academyLimits": typeof lib_academyLimits;
  "lib/academyStudents": typeof lib_academyStudents;
  "lib/accountInvitations": typeof lib_accountInvitations;
  "lib/auth": typeof lib_auth;
  "lib/ibjjfGraduation": typeof lib_ibjjfGraduation;
  "lib/imageValidation": typeof lib_imageValidation;
  "lib/photoModeration": typeof lib_photoModeration;
  "lib/portalBilling": typeof lib_portalBilling;
  "lib/privacy": typeof lib_privacy;
  "lib/requestBody": typeof lib_requestBody;
  "lib/stripeApi": typeof lib_stripeApi;
  "lib/studentGraduation": typeof lib_studentGraduation;
  "lib/studentPhotos": typeof lib_studentPhotos;
  "lib/studentPlans": typeof lib_studentPlans;
  "lib/validators": typeof lib_validators;
  monthlyReminderEmails: typeof monthlyReminderEmails;
  monthlyReminders: typeof monthlyReminders;
  onboarding: typeof onboarding;
  photoReports: typeof photoReports;
  privacy: typeof privacy;
  privacyEmails: typeof privacyEmails;
  provisioning: typeof provisioning;
  seeds: typeof seeds;
  stripe: typeof stripe;
  studentPhotos: typeof studentPhotos;
  studentPlans: typeof studentPlans;
  studentPortal: typeof studentPortal;
  students: typeof students;
  teachers: typeof teachers;
  teams: typeof teams;
  unities: typeof unities;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
