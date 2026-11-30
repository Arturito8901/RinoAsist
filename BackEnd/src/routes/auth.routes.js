import { Router } from "express";
import { login, forgotPassword, resetPassword, linkInstitutionalEmail, inviteStudent, validateInvite, acceptInvite } from "../controllers/auth.controller.js";
import { authRequired, roleRequired } from "../middlewares/auth.js";
import { loginLimiter, sensitiveLimiter } from "../middlewares/rateLimit.js";

const router = Router();

router.post("/login", loginLimiter, login);
router.post("/forgot-password", sensitiveLimiter, forgotPassword);
router.post("/reset-password", sensitiveLimiter, resetPassword);
router.post("/link-institutional-email", loginLimiter, linkInstitutionalEmail);

// Invitations (Invite requires admin, others are public verification)
router.post("/invite-student", authRequired, roleRequired("admin"), inviteStudent);
router.get("/validate-invite", sensitiveLimiter, validateInvite);
router.post("/accept-invite", sensitiveLimiter, acceptInvite);

export default router;
