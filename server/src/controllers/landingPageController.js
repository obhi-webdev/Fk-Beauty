import { getLandingPageDefaults } from "../services/workspaceSettings.js";
import TrackingConfig from "../models/TrackingConfig.js";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

import LandingPage from "../models/LandingPage.js";

import {
  createLandingPageSchema,
  updateLandingPageSchema,
  slugSchema,
} from "../validators/landingPageValidator.js";

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

function validationError(res, result) {
  return res.status(400).json({
    success: false,
    message: "Invalid landing page data",
    errors: result.error.issues.map(issue => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });
}

function handleError(error, res, next) {
  if (error.code === 11000) {
    return fail(
      res,
      409,
      "This landing page URL already exists"
    );
  }

  if (error.name === "ValidationError") {
    return fail(res, 400, "Landing page validation failed");
  }

  return next(error);
}

async function findPage(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    fail(res, 400, "Invalid landing page ID");
    return null;
  }

  const page = await LandingPage.findById(req.params.id);

  if (!page) {
    fail(res, 404, "Landing page not found");
    return null;
  }

  return page;
}

function publicationError(page) {
  if (!page.product.name?.trim()) {
    return "Product name is required";
  }

  if (!page.product.headline?.trim()) {
    return "Product headline is required";
  }

  if (page.product.salePrice <= 0) {
    return "Sale price must be greater than zero";
  }

  if (
    page.product.regularPrice > 0 &&
    page.product.salePrice > page.product.regularPrice
  ) {
    return "Sale price cannot exceed regular price";
  }

  if (!page.product.media.some(item => item.type === "image")) {
    return "At least one product image is required";
  }

  if (!page.orderForm.enabled) {
    return "Order form must be enabled";
  }

  if (
    page.tracking.enabled &&
    !page.tracking.metaPixelId
  ) {
    return "Meta Pixel ID is required when tracking is enabled";
  }

  return null;
}

export async function listPages(req, res, next) {
  try {
    const filter = {};

    const status = req.query.status;

    if (status && status !== "all") {
      if (!["draft", "published", "archived"].includes(status)) {
        return fail(res, 400, "Invalid page status");
      }

      filter.status = status;
    }

    const search = typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 100)
      : "";

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { slug: { $regex: escaped, $options: "i" } },
      ];
    }

    const pageNumber = Math.max(
      1,
      Math.min(
        10000,
        parseInt(req.query.page, 10) || 1
      )
    );

    const limit = Math.max(
      1,
      Math.min(
        100,
        parseInt(req.query.limit, 10) || 20
      )
    );

    const [pages, total, grouped] = await Promise.all([
      LandingPage.find(filter)
        .select(
          "title slug status product.name product.salePrice product.media createdAt updatedAt publishedAt"
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * limit)
        .limit(limit)
        .lean(),

      LandingPage.countDocuments(filter),

      LandingPage.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const stats = {
      total: 0,
      draft: 0,
      published: 0,
      archived: 0,
    };

    for (const item of grouped) {
      if (Object.hasOwn(stats, item._id)) {
        stats[item._id] = item.count;
        stats.total += item.count;
      }
    }

    return res.json({
      success: true,
      pages,
      stats,
      pagination: {
        page: pageNumber,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });

  } catch (error) {
    return next(error);
  }
}

export async function createPage(req, res, next) {
  try {
    const parsed = createLandingPageSchema.safeParse(req.body);

    if (!parsed.success) {
      return validationError(res, parsed);
    }

    const defaults = await getLandingPageDefaults();

    const page = await LandingPage.create({
      ...defaults,
      ...parsed.data,
      status: "draft",
      createdBy: req.admin._id,
    });

    return res.status(201).json({
      success: true,
      message: "Landing page created",
      page,
    });

  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getPage(req, res, next) {
  try {
    const page = await findPage(req, res);

    if (!page) return;

    return res.json({
      success: true,
      page,
    });

  } catch (error) {
    return next(error);
  }
}

export async function updatePage(req, res, next) {
  try {
    const parsed = updateLandingPageSchema.safeParse(req.body);

    if (!parsed.success) {
      return validationError(res, parsed);
    }

    const page = await findPage(req, res);

    if (!page) return;

    if (page.status === "archived") {
      return fail(
        res,
        409,
        "Restore this page before editing"
      );
    }

    if (
      page.status === "published" &&
      parsed.data.slug &&
      parsed.data.slug !== page.slug
    ) {
      return fail(
        res,
        409,
        "Unpublish this page before changing its URL"
      );
    }

    const nestedFields = new Set([
      "product",
      "design",
      "delivery",
      "orderForm",
      "tracking",
      "seo",
      "contact",
    ]);

    for (const [key, value] of Object.entries(parsed.data)) {
      if (nestedFields.has(key)) {
        for (const [field, fieldValue] of Object.entries(value)) {
          page.set(`${key}.${field}`, fieldValue);
        }
      } else {
        page.set(key, value);
      }
    }

    if (
      page.product.regularPrice > 0 &&
      page.product.salePrice > page.product.regularPrice
    ) {
      return fail(
        res,
        400,
        "Sale price cannot exceed regular price"
      );
    }

    if (page.status === "published") {
      const error = publicationError(page);

      if (error) {
        return fail(res, 400, error);
      }
    }

    await page.save();

    return res.json({
      success: true,
      message: "Landing page updated",
      page,
    });

  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function duplicatePage(req, res, next) {
  try {
    const source = await findPage(req, res);

    if (!source) return;

    const fields = [
      "product",
      "sections",
      "design",
      "delivery",
      "orderForm",
      "seo",
      "contact",
    ];

    const data = source.toObject();
    const copy = {};

    for (const field of fields) {
      copy[field] = data[field];
    }

    const base = source.slug
      .slice(0, 80)
      .replace(/-+$/, "");

    const suffix = randomBytes(4).toString("hex");

    const page = await LandingPage.create({
      ...copy,
      title: `${source.title.slice(0, 193)} (Copy)`,
      slug: `${base}-copy-${suffix}`,
      status: "draft",
      publishedAt: null,
      createdBy: req.admin._id,
      tracking: {
        metaPixelId: "",
        enabled: false,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Landing page duplicated",
      page,
    });

  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function publishPage(req, res, next) {
  try {
    const page = await findPage(req, res);

    if (!page) return;

    if (page.status === "archived") {
      return fail(res, 409, "Restore this page first");
    }

    const error = publicationError(page);

    if (error) {
      return fail(res, 400, error);
    }

    if (page.status !== "published") {
      page.status = "published";
      page.publishedAt = new Date();

      await page.save();
    }

    return res.json({
      success: true,
      message: "Landing page published",
      page,
    });

  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function unpublishPage(req, res, next) {
  try {
    const page = await findPage(req, res);

    if (!page) return;

    if (page.status === "archived") {
      return fail(res, 409, "Restore this page first");
    }

    page.status = "draft";
    page.publishedAt = null;

    await page.save();

    return res.json({
      success: true,
      message: "Landing page unpublished",
      page,
    });

  } catch (error) {
    return next(error);
  }
}

export async function archivePage(req, res, next) {
  try {
    const page = await findPage(req, res);

    if (!page) return;

    page.status = "archived";
    page.publishedAt = null;

    await page.save();

    return res.json({
      success: true,
      message: "Landing page archived",
      page,
    });

  } catch (error) {
    return next(error);
  }
}

export async function restorePage(req, res, next) {
  try {
    const page = await findPage(req, res);

    if (!page) return;

    if (page.status !== "archived") {
      return fail(res, 409, "Page is not archived");
    }

    page.status = "draft";
    page.publishedAt = null;

    await page.save();

    return res.json({
      success: true,
      message: "Landing page restored",
      page,
    });

  } catch (error) {
    return next(error);
  }
}

export async function getPublicPage(req, res, next) {
  try {
    const parsed = slugSchema.safeParse(req.params.slug);

    if (!parsed.success) {
      return fail(res, 404, "Landing page not found");
    }

    const page = await LandingPage.findOne({
      slug: parsed.data,
      status: "published",
    })
      .select(
        "title slug product sections design delivery orderForm tracking seo contact"
      )
      .lean();

    if (!page) {
      return fail(res, 404, "Landing page not found");
    }

    page.sections = page.sections.filter(
      section => section.enabled
    );

    // Public-safe marketing configuration.
    const defaultEvents = {
      pageView: true,
      viewContent: true,
      initiateCheckout: true,
      purchase: true,
    };

    const pixelId = page.tracking?.metaPixelId || "";

    const trackingEnabled =
      Boolean(page.tracking?.enabled) &&
      /^\d{5,30}$/.test(pixelId);

    let events = defaultEvents;
    let testMode = false;
    let trackingMode = "consent_first";

    if (trackingEnabled) {
      const config = await TrackingConfig.findOne({
        landingPage: page._id,
        pixelId,
      }).select("events testMode trackingMode").lean();

      testMode = Boolean(config?.testMode);

      trackingMode =
        config?.trackingMode === "direct_authorized"
          ? "direct_authorized"
          : "consent_first";
      if (config?.events) {
        events = {
          ...defaultEvents,
          ...config.events,
        };
      }
    }

    page.tracking = {
      trackingMode,
      testMode,
      enabled: trackingEnabled,
      metaPixelId: trackingEnabled ? pixelId : "",
      events,
    };


    res.set("Cache-Control", "no-store");

    return res.json({
      success: true,
      page,
    });

  } catch (error) {
    return next(error);
  }
}
