import { onRequestPost as __api_billing_checkout_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\checkout.js"
import { onRequestPost as __api_billing_gumroad_checkout_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\gumroad-checkout.js"
import { onRequestPost as __api_billing_gumroad_entitlement_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\gumroad-entitlement.js"
import { onRequestGet as __api_billing_gumroad_status_js_onRequestGet } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\gumroad-status.js"
import { onRequestPost as __api_billing_paymongo_checkout_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\paymongo-checkout.js"
import { onRequestPost as __api_billing_paymongo_entitlement_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\paymongo-entitlement.js"
import { onRequestGet as __api_billing_paymongo_status_js_onRequestGet } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\paymongo-status.js"
import { onRequestPost as __api_billing_paymongo_webhook_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\paymongo-webhook.js"
import { onRequestGet as __api_billing_status_js_onRequestGet } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\status.js"
import { onRequestPost as __api_billing_webhook_js_onRequestPost } from "C:\\Users\\richa\\OneDrive\\Desktop\\Website2\\functions\\api\\billing\\webhook.js"

export const routes = [
    {
      routePath: "/api/billing/checkout",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_checkout_js_onRequestPost],
    },
  {
      routePath: "/api/billing/gumroad-checkout",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_gumroad_checkout_js_onRequestPost],
    },
  {
      routePath: "/api/billing/gumroad-entitlement",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_gumroad_entitlement_js_onRequestPost],
    },
  {
      routePath: "/api/billing/gumroad-status",
      mountPath: "/api/billing",
      method: "GET",
      middlewares: [],
      modules: [__api_billing_gumroad_status_js_onRequestGet],
    },
  {
      routePath: "/api/billing/paymongo-checkout",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_paymongo_checkout_js_onRequestPost],
    },
  {
      routePath: "/api/billing/paymongo-entitlement",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_paymongo_entitlement_js_onRequestPost],
    },
  {
      routePath: "/api/billing/paymongo-status",
      mountPath: "/api/billing",
      method: "GET",
      middlewares: [],
      modules: [__api_billing_paymongo_status_js_onRequestGet],
    },
  {
      routePath: "/api/billing/paymongo-webhook",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_paymongo_webhook_js_onRequestPost],
    },
  {
      routePath: "/api/billing/status",
      mountPath: "/api/billing",
      method: "GET",
      middlewares: [],
      modules: [__api_billing_status_js_onRequestGet],
    },
  {
      routePath: "/api/billing/webhook",
      mountPath: "/api/billing",
      method: "POST",
      middlewares: [],
      modules: [__api_billing_webhook_js_onRequestPost],
    },
  ]