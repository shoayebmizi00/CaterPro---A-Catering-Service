import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  createStripeCheckoutController,
  verifyStripeCheckoutController,
} from "./stripe-payments.controller.js";
import {
  sslCommerzCallbackController,
  sslCommerzCancelController,
  sslCommerzFailController,
  sslCommerzIpnController,
  sslCommerzSuccessController,
  verifySslCommerzPaymentController,
} from "./sslcommerz-payments.controller.js";
import { listCustomerPaymentsController } from "./payments.controller.js";
import { customerPaymentsQuerySchema } from "./payments.validation.js";
import {
  createStripeCheckoutSchema,
  verifyStripeCheckoutSchema,
} from "./stripe-payments.validation.js";
import { verifySslCommerzPaymentSchema } from "./sslcommerz-payments.validation.js";

export const customerPaymentsRouter = Router();

customerPaymentsRouter.post(
  "/sslcommerz/success",
  sslCommerzSuccessController,
);
customerPaymentsRouter.post("/sslcommerz/fail", sslCommerzFailController);
customerPaymentsRouter.post(
  "/sslcommerz/cancel",
  sslCommerzCancelController,
);
customerPaymentsRouter.post("/sslcommerz/ipn", sslCommerzIpnController);
customerPaymentsRouter.post(
  "/sslcommerz/callback",
  sslCommerzCallbackController,
);
customerPaymentsRouter.post(
  "/sslcommerz/verify",
  requireAuth,
  requireRole("customer"),
  validateRequest({ body: verifySslCommerzPaymentSchema }),
  verifySslCommerzPaymentController,
);

customerPaymentsRouter.post(
  "/checkout-session",
  requireAuth,
  requireRole("customer"),
  validateRequest({ body: createStripeCheckoutSchema }),
  createStripeCheckoutController,
);

customerPaymentsRouter.post(
  "/verify-checkout-session",
  requireAuth,
  requireRole("customer"),
  validateRequest({ body: verifyStripeCheckoutSchema }),
  verifyStripeCheckoutController,
);

customerPaymentsRouter.get(
  "/",
  requireAuth,
  requireRole("customer"),
  validateRequest({ query: customerPaymentsQuerySchema }),
  listCustomerPaymentsController,
);
