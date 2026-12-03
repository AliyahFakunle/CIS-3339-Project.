// This file contains API endpoints for interacting with the "events" collection in the MongoDB database
const express = require("express");
const router = express.Router();

const requireAuth = require("../auth/requireAuth");
const requireRole = require("../auth/requireRole");
const withOrg = require("../auth/withOrg");
const asyncHandler = require("../middleware/asyncHandler");
const { HttpError } = require("../middleware/errorHandler");
const { objectId, searchText, pickFields } = require("../utils/routeInput");

// importing data model schemas
const { events, clients, services } = require("../models/models");

// Attendance and every other read require the same authenticated tenant.
router.use(requireAuth);

const writableFields = ["name", "services", "date", "address", "description", "attendees"];

async function requireClient(id, req) {
  const client = await clients.findOne(withOrg({ _id: id }, req, "orgs"));
  if (!client) throw new HttpError(404, "Client not found");
  return client;
}

async function requireService(id, req) {
  const service = await services.findOne(withOrg({ _id: id }, req));
  if (!service) throw new HttpError(404, "Service not found");
  return service;
}

// Generic event writes must not bypass the tenant checks on registration.
async function validateReferences(input, req) {
  for (const [field, model, tenantField, label] of [
    ["services", services, "org", "Service"],
    ["attendees", clients, "orgs", "Client"]
  ]) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    if (!Array.isArray(input[field])) throw new HttpError(400, `${label} IDs must be an array`);
    const ids = [...new Set(input[field].map((value) => objectId(value, `${label} ID`).toLowerCase()))];
    if (ids.length) {
      const count = await model.countDocuments(withOrg({ _id: { $in: ids } }, req, tenantField));
      if (count !== ids.length) throw new HttpError(404, `${label} not found`);
    }
  }
}

// API endpoint to get all events for org
router.get("/", asyncHandler(async (req, res) => {
  const data = await events.find(withOrg({}, req)).sort({ date: -1 });
  res.json(data);
}));

// API endpoint to GET single event by ID
router.get("/id/:id", asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, "Event ID");
  const event = await events.findOne(withOrg({ _id: id }, req));
  if (!event) throw new HttpError(404, "Event not found");
  res.json(event);
}));

// API endpoint to GET events based on search query
// Ex: '...?name=Food&searchBy=name'
router.get("/search/", asyncHandler(async (req, res) => {
  const dbQuery = {};
  switch (req.query.searchBy) {
    case "name":
      dbQuery.name = { $regex: searchText(req.query.name, "Event name"), $options: "i" };
      break;
    case "date": {
      const value = req.query.eventDate;
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new HttpError(400, "Invalid event date");
      }
      const date = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new HttpError(400, "Invalid event date");
      }
      dbQuery.date = value;
      break;
    }
    default:
      throw new HttpError(400, "invalid searchBy");
  }
  const data = await events.find(withOrg(dbQuery, req));
  res.json(data);
}));

// API endpoint to GET events for which a client is signed up
router.get("/client/:id", asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, "Client ID");
  await requireClient(id, req);
  const data = await events.find(withOrg({ attendees: id }, req));
  res.json(data);
}));

// API endpoint to GET events for which a client is not signed up
router.get(
  "/client/:id/not-registered",
  asyncHandler(async (req, res) => {
    const id = objectId(req.params.id, "Client ID");
    await requireClient(id, req);
    const eventsNotRegistered = await events.find(withOrg({ attendees: { $nin: [id] } }, req));
    res.json(eventsNotRegistered);
  })
);

// API endpoint to GET attendee details for an event
router.get("/attendees/:id", asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, "Event ID");
  const event = await events.findOne(withOrg({ _id: id }, req));
  if (!event) throw new HttpError(404, "Event not found");
  const attendeeIds = event.attendees.map((attendee) => attendee.toString());
  const data = await clients.find(withOrg({ _id: { $in: attendeeIds } }, req, "orgs"));
  res.json(data);
}));

// API endpoint to GET all events for a given service
router.get("/service/:id", asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, "Service ID");
  await requireService(id, req);
  const eventsWithService = await events
    .find(withOrg({ services: { $in: [id] } }, req))
    .select({ _id: 1, name: 1, date: 1, address: { line1: 1 } })
    .lean();
  res.json(eventsWithService);
}));

// API endpoint to POST new event
router.post("/", requireRole("editor"), asyncHandler(async (req, res) => {
  const newEvent = pickFields(req.body, writableFields);
  await validateReferences(newEvent, req);
  await events.create(withOrg(newEvent, req));
  res.status(200).send("New event created successfully");
}));

// API endpoint to PUT -> update event
router.put("/update/:id", requireRole("editor"), asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, "Event ID");
  const changes = pickFields(req.body, writableFields);
  await validateReferences(changes, req);
  const event = await events.findOneAndUpdate(
    withOrg({ _id: id }, req),
    { $set: changes },
    { new: true, runValidators: true }
  );
  if (!event) throw new HttpError(404, "Event not found");
  res.status(200).send("Event updated successfully");
}));


 // API endpoint to register a client for an event
router.put("/register", requireRole("editor"), async (req, res, next) => {
  try {
    const eventId = req.query.event;
    const clientId = req.query.client;
    const orgId = req.user.orgId;

    // Require an authenticated organization
    if (!orgId) {
      return res.status(401).json({
        error: "Organization information missing"
      });
    }

    // Validate event and client IDs
    const validId = (id) =>
      typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

    if (!validId(eventId) || !validId(clientId)) {
      return res.status(404).json({
        error: "Client or event not found"
      });
    }

    // Verify that the client belongs to the organization
    const client = await clients.findOne(withOrg({ _id: clientId }, req, "orgs"));

    if (!client) {
      return res.status(404).json({
        error: "Client not found"
      });
    }

    // Atomically register the client only if not registered
    const updatedEvent = await events.findOneAndUpdate(
      withOrg({
        _id: eventId,
        attendees: { $ne: clientId }
      }, req),
      {
        $addToSet: { attendees: clientId }
      },
      { new: true }
    );

    if (updatedEvent) {
      return res.status(200).json(updatedEvent);
    }

    // Distinguish missing events from duplicate registrations
    const event = await events.findOne(withOrg({ _id: eventId }, req));

    if (!event) {
      return res.status(404).json({
        error: "Event not found"
      });
    }

    return res.status(200).json({
      message: "Already registered"
    });

  } catch (error) {
    next(error);
  }
});


// API endpoint to deregister a client from an event
router.put("/deregister", requireRole("editor"), async (req, res, next) => {
  try {
    const eventId = req.query.event;
    const clientId = req.query.client;
    const orgId = req.user.orgId;

    // Require an authenticated organization
    if (!orgId) {
      return res.status(401).json({
        error: "Organization information missing"
      });
    }

    // Validate event and client IDs
    const validId = (id) =>
      typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

    if (!validId(eventId) || !validId(clientId)) {
      return res.status(404).json({
        error: "Client or event not found"
      });
    }

    // Verify that the client belongs to the organization
    const client = await clients.findOne(withOrg({ _id: clientId }, req, "orgs"));

    if (!client) {
      return res.status(404).json({
        error: "Client not found"
      });
    }

    // Remove the client only if currently registered
    const updatedEvent = await events.findOneAndUpdate(
      withOrg({
        _id: eventId,
        attendees: clientId
      }, req),
      {
        $pull: { attendees: clientId }
      },
      { new: true }
    );

    if (updatedEvent) {
      return res.status(200).json(updatedEvent);
    }

    // Check whether the event exists in the organization
    const event = await events.findOne(withOrg({ _id: eventId }, req));

    if (!event) {
      return res.status(404).json({
        error: "Event not found"
      });
    }

    // Deregistering an unregistered client is not an error
    return res.status(200).json({
      message: "Not registered"
    });

  } catch (error) {
    next(error);
  }
});

// API endpoint to hard DELETE event by ID
router.delete("/:id", requireRole("editor"), asyncHandler(async (req, res) => {
  const id = objectId(req.params.id, "Event ID");
  const event = await events.findOne(withOrg({ _id: id }, req));
  if (!event) throw new HttpError(404, "Event not found");
  if (event.attendees.length) throw new HttpError(400, "Event has attendees and can't be deleted.");

  // Recheck the dependency in the delete itself if a registration raced the read.
  const deleted = await events.findOneAndDelete(withOrg({ _id: id, attendees: { $size: 0 } }, req));
  if (!deleted) {
    const current = await events.findOne(withOrg({ _id: id }, req));
    if (!current) throw new HttpError(404, "Event not found");
    throw new HttpError(400, "Event has attendees and can't be deleted.");
  }
  res.status(200).send("Event deleted successfully");
}));

// GET event attendance for the past two months for dashboard
router.get("/attendance", asyncHandler(async (req, res) => {
  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
  const data = await events.find(withOrg({ date: { $gte: twoMonthsAgo } }, req)).sort({ date: 1 });
  res.json(data);
}));

module.exports = router;
