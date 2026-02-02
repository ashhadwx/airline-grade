/**
 * Seed script: run with npm run seed
 * Requires MONGODB_URI in env (from .env or .env.local).
 * Seeds: 1 org, 1 super admin, 1 org admin, 2 managers, 6 crew, sample duties/leaves/notifications.
 */
import dotenv from "dotenv";

// Load .env then .env.local (same order as Next.js; .env.local overrides)
dotenv.config();
dotenv.config({ path: ".env.local" });

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  Organization,
  User,
  Duty,
  LeaveRequest,
  Notification,
  Subscription,
} from "../lib/models";
import { getPlanPricing, calculateEndDate } from "../lib/subscriptions/pricing";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is required");
  process.exit(1);
}

async function seed(mongoUri: string) {
  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB");

  // Create Demo Airline with Enterprise Plan
  const demoOrg = await Organization.findOneAndUpdate(
    { code: "DEMO" },
    {
      name: "Demo Airline",
      code: "DEMO",
      timezone: "Asia/Kolkata",
      subscriptionStatus: "active",
      subscriptionExpiresAt: calculateEndDate(new Date(), "yearly"),
      settings: {
        minRestHours: 12,
        maxDutyHoursPerDay: 14,
        maxDutyHoursPerWeek: 60,
        allowOverride: true,
        bases: ["COK", "CCJ", "MAA"],
        dutyTypes: ["flight", "standby", "off", "rest", "training"],
      },
    },
    { upsert: true, new: true }
  );
  const orgId = demoOrg._id;
  console.log("Organization:", demoOrg.name);

  // Create Enterprise subscription for Demo Airline
  const enterprisePricing = getPlanPricing("enterprise", "yearly");
  const enterpriseStartDate = new Date();
  const enterpriseEndDate = calculateEndDate(enterpriseStartDate, "yearly");
  
  await Subscription.findOneAndUpdate(
    { orgId, plan: "enterprise", status: "active" },
    {
      orgId,
      plan: "enterprise",
      billingPeriod: "yearly",
      status: "active",
      paymentGateway: "razorpay",
      amount: enterprisePricing.amount,
      currency: enterprisePricing.currency,
      startDate: enterpriseStartDate,
      endDate: enterpriseEndDate,
      nextBillingDate: enterpriseEndDate,
      metadata: { seeded: true },
    },
    { upsert: true, new: true }
  );
  console.log("✓ Demo Airline: Enterprise Plan subscription created");

  // Create Cathay Pacific with Basic Plan
  const cathayOrg = await Organization.findOneAndUpdate(
    { code: "CPA" },
    {
      name: "Cathay Pacific",
      code: "CPA",
      timezone: "Asia/Hong_Kong",
      subscriptionStatus: "active",
      subscriptionExpiresAt: calculateEndDate(new Date(), "monthly"),
      settings: {
        minRestHours: 12,
        maxDutyHoursPerDay: 14,
        maxDutyHoursPerWeek: 60,
        allowOverride: true,
        bases: ["HKG", "TPE", "BKK"],
        dutyTypes: ["flight", "standby", "off", "rest"],
      },
    },
    { upsert: true, new: true }
  );
  const cathayOrgId = cathayOrg._id;
  console.log("Organization:", cathayOrg.name);

  // Create Basic subscription for Cathay Pacific
  const basicPricing = getPlanPricing("basic", "monthly");
  const basicStartDate = new Date();
  const basicEndDate = calculateEndDate(basicStartDate, "monthly");
  
  await Subscription.findOneAndUpdate(
    { orgId: cathayOrgId, plan: "basic", status: "active" },
    {
      orgId: cathayOrgId,
      plan: "basic",
      billingPeriod: "monthly",
      status: "active",
      paymentGateway: "razorpay",
      amount: basicPricing.amount,
      currency: basicPricing.currency,
      startDate: basicStartDate,
      endDate: basicEndDate,
      nextBillingDate: basicEndDate,
      metadata: { seeded: true },
    },
    { upsert: true, new: true }
  );
  console.log("✓ Cathay Pacific: Basic Plan subscription created");

  const hash = await bcrypt.hash("Demo@1234", 10);

  const superAdmin = await User.findOneAndUpdate(
    { orgId, email: "superadmin@demo.com" },
    {
      orgId,
      name: "Super Admin",
      email: "superadmin@demo.com",
      passwordHash: hash,
      role: "super_admin",
      status: "active",
    },
    { upsert: true, new: true }
  );

  const orgAdmin = await User.findOneAndUpdate(
    { orgId, email: "admin@demo.com" },
    {
      orgId,
      name: "Org Admin",
      email: "admin@demo.com",
      passwordHash: hash,
      role: "org_admin",
      status: "active",
      base: "COK",
    },
    { upsert: true, new: true }
  );

  const managers = await Promise.all([
    User.findOneAndUpdate(
      { orgId, email: "manager1@demo.com" },
      {
        orgId,
        name: "Manager One",
        email: "manager1@demo.com",
        passwordHash: hash,
        role: "manager",
        status: "active",
        base: "COK",
      },
      { upsert: true, new: true }
    ),
    User.findOneAndUpdate(
      { orgId, email: "manager2@demo.com" },
      {
        orgId,
        name: "Manager Two",
        email: "manager2@demo.com",
        passwordHash: hash,
        role: "manager",
        status: "active",
        base: "MAA",
      },
      { upsert: true, new: true }
    ),
  ]);

  const crewEmails = [
    "crew1@demo.com",
    "crew2@demo.com",
    "crew3@demo.com",
    "crew4@demo.com",
    "crew5@demo.com",
    "crew6@demo.com",
  ];
  const crew = await Promise.all(
    crewEmails.map((email, i) =>
      User.findOneAndUpdate(
        { orgId, email },
        {
          orgId,
          name: `Crew ${i + 1}`,
          email,
          passwordHash: hash,
          role: "crew",
          status: "active",
          base: i % 2 === 0 ? "COK" : "MAA",
          employeeId: `E${1000 + i}`,
        },
        { upsert: true, new: true }
      )
    )
  );

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  await Duty.deleteMany({ orgId });
  for (let d = 0; d < 7; d++) {
    const day = new Date(startOfMonth);
    day.setDate(day.getDate() + d);
    const report = new Date(day);
    report.setHours(6, 0, 0, 0);
    const dep = new Date(day);
    dep.setHours(8, 0, 0, 0);
    const arr = new Date(day);
    arr.setHours(10, 30, 0, 0);
    const debrief = new Date(day);
    debrief.setHours(11, 0, 0, 0);
    await Duty.create({
      orgId,
      type: "flight",
      start: report,
      end: debrief,
      base: "COK",
      metadata: {
        flightNo: `IX${100 + d}`,
        origin: "COK",
        destination: "MAA",
        reportTime: report,
        departure: dep,
        arrival: arr,
        debriefTime: debrief,
      },
      assignedUserIds: [crew[0]._id, crew[1]._id],
      createdBy: orgAdmin._id,
    });
  }
  console.log("Duties created");

  await LeaveRequest.deleteMany({ orgId });
  await LeaveRequest.create({
    orgId,
    userId: crew[0]._id,
    type: "vacation",
    start: new Date(now.getFullYear(), now.getMonth(), 15),
    end: new Date(now.getFullYear(), now.getMonth(), 18),
    status: "pending",
    reason: "Family trip",
  });
  await LeaveRequest.create({
    orgId,
    userId: crew[1]._id,
    type: "casual",
    start: new Date(now.getFullYear(), now.getMonth(), 20),
    end: new Date(now.getFullYear(), now.getMonth(), 20),
    status: "approved",
    reason: "Personal",
    reviewedBy: orgAdmin._id,
    reviewedAt: new Date(),
  });
  console.log("Leave requests created");

  await Notification.deleteMany({ orgId });
  await Notification.create({
    orgId,
    userId: crew[0]._id,
    type: "schedule_assigned",
    title: "Duty assigned",
    body: "You have been assigned to IX100 on " + startOfMonth.toLocaleDateString(),
    link: "/roster",
  });
  await Notification.create({
    orgId,
    userId: crew[1]._id,
    type: "leave_approved",
    title: "Leave approved",
    body: "Your casual leave has been approved.",
    link: "/leaves",
    readAt: new Date(),
  });
  console.log("Notifications created");

  console.log("\nSeed complete.");
  console.log("Login with:");
  console.log("  Super Admin: superadmin@demo.com / Demo@1234");
  console.log("  Org Admin:   admin@demo.com / Demo@1234");
  console.log("  Manager:     manager1@demo.com / Demo@1234");
  console.log("  Crew:        crew1@demo.com / Demo@1234");
  await mongoose.disconnect();
  process.exit(0);
}

seed(uri).catch((e) => {
  console.error(e);
  process.exit(1);
});
