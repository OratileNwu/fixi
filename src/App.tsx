
import { useEffect, useState, type FormEvent } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";

import {
    AnimatePresence,
    motion,
    useReducedMotion,
} from "motion/react";

import {
    ArrowRight,
    Check,
    CheckCircle2,
    Eye,
    EyeOff,
    LockKeyhole,
    LogOut,
    Mail,
    RefreshCw,
    ShieldCheck,
    UserRound,
} from "lucide-react";

import { auth } from "./lib/firebase/firebase";

import {
    createFixiProfile,
    getFixiProfile,
    loginAccount,
    logoutAccount,
    refreshUser,
    registerAccount,
    resendVerificationEmail,
} from "./features/fixi/auth/authService";

import type { User as FixiProfile } from "./features/fixi/domain/types";
import FixiLogo from "./components/brand/FixiLogo";
import fixiVideo from "./assets/fixi-maintenance-in-motion.mp4";

import "./App.css";

type AuthMode = "login" | "register";

const PENDING_STUDENT_NUMBER_KEY = "fixi.pendingStudentNumber";
const PENDING_PERSONAL_EMAIL_KEY = "fixi.pendingPersonalEmail";

function getAuthErrorMessage(error: unknown): string {
    const code =
        typeof error === "object" &&
            error !== null &&
            "code" in error
            ? String(error.code)
            : "";

    switch (code) {
        case "auth/email-already-in-use":
            return "An account with this university email already exists.";

        case "auth/invalid-email":
            return "Please enter a valid email address.";

        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "The university email or password is incorrect.";

        case "auth/weak-password":
            return "Your password must be at least 8 characters long.";

        case "auth/too-many-requests":
            return "Too many attempts. Please wait a moment and try again.";

        case "auth/network-request-failed":
            return "A network error occurred. Check your connection and try again.";

        case "auth/user-disabled":
            return "This account has been disabled. Please contact support.";

        default:
            return "Something went wrong. Please try again.";
    }
}

function getProfileErrorMessage(error: unknown): string {
    const code =
        typeof error === "object" &&
            error !== null &&
            "code" in error
            ? String(error.code)
            : "";

    switch (code) {
        case "functions/already-exists":
            return "A Fixi profile already exists with different details. Please contact support.";

        case "functions/permission-denied":
            return "Your university email verification could not be confirmed. Please refresh your verification status.";

        case "functions/unauthenticated":
            return "Your session has expired. Please sign in again.";

        case "functions/invalid-argument":
            return "Please check your student number and personal email address.";

        case "functions/unavailable":
            return "The Fixi service is temporarily unavailable. Please try again.";

        case "functions/not-found":
            return "The profile creation service could not be found. Check that the Functions emulator is running.";

        case "functions/failed-precondition":
            return "Your account is missing information required to create a Fixi profile.";

        default:
            return "We couldn't create your profile. Please try again.";
    }
}

function VisualPanel() {
    const shouldReduceMotion = useReducedMotion();

    return (
        <section className="visual-panel">
            <div className="visual-panel-top">
                <FixiLogo light />
                <span className="visual-panel-label">
                    RESIDENCE CARE PLATFORM
                </span>
            </div>

            <motion.div
                className="visual-panel-content"
                initial={
                    shouldReduceMotion
                        ? false
                        : { opacity: 0, y: 24 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
            >
                <div className="video-frame">
                    <video
                        className="visual-panel-video"
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        aria-label="Fixi maintenance animation"
                    >
                        <source src={fixiVideo} type="video/mp4" />
                        Your browser does not support video.
                    </video>
                </div>

                <div className="visual-panel-copy">
                    <span className="eyebrow">
                        A BETTER WAY TO REPORT
                    </span>

                    <h1>
                        Residence care.
                        <br />
                        <span>Without the run-around.</span>
                    </h1>

                    <p>
                        A simpler way for student residence leaders
                        to report maintenance issues, follow progress,
                        and keep their communities moving.
                    </p>
                </div>
            </motion.div>

            <div className="visual-panel-bottom">
                <span>Keep calm. Get Fixi.</span>
                <span>Built for better residence living.</span>
            </div>
        </section>
    );
}

function LoadingScreen() {
    return (
        <main className="loading-screen">
            <div className="loading-content">
                <FixiLogo />
                <div className="loading-spinner" />
                <p>Preparing your Fixi experience...</p>
            </div>
        </main>
    );
}

function App() {
    const shouldReduceMotion = useReducedMotion();

    const [user, setUser] = useState<User | null>(null);
    const [authLoading, setAuthLoading] = useState(true);

    const [mode, setMode] = useState<AuthMode>("login");

    const [fullName, setFullName] = useState("");

    const [studentNumber, setStudentNumber] = useState(
        () => sessionStorage.getItem(PENDING_STUDENT_NUMBER_KEY) ?? "",
    );

    const [universityEmail, setUniversityEmail] = useState("");

    const [personalEmail, setPersonalEmail] = useState(
        () => sessionStorage.getItem(PENDING_PERSONAL_EMAIL_KEY) ?? "",
    );

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [submitting, setSubmitting] = useState(false);
    const [resending, setResending] = useState(false);

    const [checkingVerification, setCheckingVerification] =
        useState(false);

    const [profileCreating, setProfileCreating] = useState(false);

    const [profile, setProfile] = useState<FixiProfile | null>(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileChecked, setProfileChecked] = useState(false);
    const [profileLookupError, setProfileLookupError] = useState("");

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    // Listen for Firebase Authentication state changes.
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
            setAuthLoading(false);
        });

        return unsubscribe;
    }, []);

    // Automatically retrieve the existing Fixi profile
    // whenever a verified user signs in.
    useEffect(() => {
        let active = true;

        async function checkExistingProfile() {
            if (!user?.emailVerified) {
                setProfile(null);
                setProfileChecked(false);
                setProfileLookupError("");
                setProfileLoading(false);
                return;
            }

            setProfileLoading(true);
            setProfileChecked(false);
            setProfileLookupError("");

            try {
                const existingProfile = await getFixiProfile(user.uid);

                if (active) {
                    setProfile(existingProfile);
                    setProfileChecked(true);
                }
            } catch (err) {
                console.error(
                    "Failed to retrieve Fixi profile:",
                    err,
                );

                if (active) {
                    setProfileLookupError(
                        "We couldn't check your Fixi profile. Please try again.",
                    );
                    setProfileChecked(true);
                }
            } finally {
                if (active) {
                    setProfileLoading(false);
                }
            }
        }

        void checkExistingProfile();

        return () => {
            active = false;
        };
    }, [user?.uid, user?.emailVerified]);

    function changeMode(nextMode: AuthMode) {
        setMode(nextMode);
        setError("");
        setNotice("");
        setPassword("");
        setConfirmPassword("");
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setNotice("");

        if (mode === "register") {
            if (fullName.trim().length < 2) {
                setError("Please enter your full name.");
                return;
            }

            if (!studentNumber.trim()) {
                setError("Your university student number is required.");
                return;
            }

            if (studentNumber.trim().length > 32) {
                setError("Your student number is too long.");
                return;
            }

            if (!universityEmail.trim() || !personalEmail.trim()) {
                setError("Both email addresses are required.");
                return;
            }

            if (
                universityEmail.trim().toLowerCase() ===
                personalEmail.trim().toLowerCase()
            ) {
                setError("Please provide two different email addresses.");
                return;
            }

            if (password.length < 8) {
                setError(
                    "Your password must contain at least 8 characters.",
                );
                return;
            }

            if (password !== confirmPassword) {
                setError("Your passwords do not match.");
                return;
            }
        }

        setSubmitting(true);

        try {
            if (mode === "register") {
                await registerAccount(
                    fullName.trim(),
                    universityEmail.trim(),
                    password,
                );

                sessionStorage.setItem(
                    PENDING_STUDENT_NUMBER_KEY,
                    studentNumber.trim(),
                );

                sessionStorage.setItem(
                    PENDING_PERSONAL_EMAIL_KEY,
                    personalEmail.trim(),
                );

                setNotice(
                    "Your account has been created. Verify your university email address to continue.",
                );
            } else {
                await loginAccount(
                    universityEmail.trim(),
                    password,
                );
            }
        } catch (err) {
            setError(getAuthErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    }

    async function handleResendVerification() {
        if (!user) return;

        setError("");
        setNotice("");
        setResending(true);

        try {
            await resendVerificationEmail(user);

            setNotice(
                "A new university email verification link has been generated.",
            );
        } catch (err) {
            setError(getAuthErrorMessage(err));
        } finally {
            setResending(false);
        }
    }

    async function handleCheckVerification() {
        if (!user) return;

        setError("");
        setNotice("");
        setCheckingVerification(true);

        try {
            const updatedUser = await refreshUser(user);

            if (updatedUser?.emailVerified) {
                setNotice(
                    "Your university email has been successfully verified. Checking your Fixi profile...",
                );
            } else {
                setError(
                    "Your university email has not been verified yet. Please check your verification link.",
                );
            }

            setUser(updatedUser);
        } catch (err) {
            setError(getAuthErrorMessage(err));
        } finally {
            setCheckingVerification(false);
        }
    }

    // Retry retrieving the profile if Firestore was unavailable.
    async function retryProfileLookup() {
        if (!user?.emailVerified) return;

        setProfileLoading(true);
        setProfileLookupError("");

        try {
            const existingProfile = await getFixiProfile(user.uid);

            setProfile(existingProfile);
            setProfileChecked(true);
        } catch (err) {
            console.error(
                "Failed to retrieve Fixi profile:",
                err,
            );

            setProfileLookupError(
                "We couldn't check your Fixi profile. Please try again.",
            );
        } finally {
            setProfileLoading(false);
        }
    }

    async function handleCreateProfile() {
        if (!user || !user.emailVerified) {
            setError(
                "Please verify your university email before continuing.",
            );
            return;
        }

        if (!studentNumber.trim()) {
            setError("Your university student number is required.");
            return;
        }

        if (!personalEmail.trim()) {
            setError("Your personal email address is required.");
            return;
        }

        if (studentNumber.trim().length > 32) {
            setError("Your student number is too long.");
            return;
        }

        setError("");
        setNotice("");
        setProfileCreating(true);

        try {
            const updatedUser = await refreshUser(user);

            if (!updatedUser?.emailVerified) {
                throw new Error("EMAIL_NOT_VERIFIED");
            }

            const result = await createFixiProfile(
                studentNumber.trim(),
                personalEmail.trim(),
            );

            // Confirm that the profile was actually saved in Firestore.
            const savedProfile = await getFixiProfile(updatedUser.uid);

            if (!savedProfile) {
                throw new Error("PROFILE_NOT_FOUND");
            }

            setUser(updatedUser);
            setProfile(savedProfile);
            setProfileChecked(true);
            setProfileLookupError("");

            sessionStorage.removeItem(PENDING_STUDENT_NUMBER_KEY);
            sessionStorage.removeItem(PENDING_PERSONAL_EMAIL_KEY);

            setNotice(result.message);
        } catch (err) {
            if (
                err instanceof Error &&
                err.message === "EMAIL_NOT_VERIFIED"
            ) {
                setError(
                    "Please verify your university email before creating your profile.",
                );
            } else if (
                err instanceof Error &&
                err.message === "PROFILE_NOT_FOUND"
            ) {
                setError(
                    "Your profile creation was submitted, but we couldn't retrieve it. Please try checking your profile again.",
                );
            } else {
                setError(getProfileErrorMessage(err));
            }
        } finally {
            setProfileCreating(false);
        }
    }

    async function handleLogout() {
        setError("");
        setNotice("");

        try {
            await logoutAccount();

            setPassword("");
            setConfirmPassword("");
            setFullName("");
            setStudentNumber("");
            setUniversityEmail("");
            setPersonalEmail("");

            setProfile(null);
            setProfileChecked(false);
            setProfileLookupError("");

            setMode("login");

            sessionStorage.removeItem(PENDING_STUDENT_NUMBER_KEY);
            sessionStorage.removeItem(PENDING_PERSONAL_EMAIL_KEY);
        } catch (err) {
            setError(getAuthErrorMessage(err));
        }
    }

    if (
        authLoading ||
        (user?.emailVerified &&
            (!profileChecked || profileLoading))
    ) {
        return <LoadingScreen />;
    }

    const isVerified = Boolean(user?.emailVerified);

    const pageTransition = shouldReduceMotion
        ? { duration: 0 }
        : { duration: 0.35, ease: "easeOut" as const };

    return (
        <main className="auth-layout">
            <VisualPanel />

            <section className="auth-panel">
                <div className="auth-panel-top">
                    <FixiLogo />

                    <span className="auth-panel-top-caption">
                        STUDENT RESIDENCE SUPPORT
                    </span>
                </div>

                <div className="auth-content">
                    <AnimatePresence mode="wait">
                        {!user && (
                            <motion.div
                                key="auth"
                                className="auth-view"
                                initial={
                                    shouldReduceMotion
                                        ? false
                                        : { opacity: 0, y: 12 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={
                                    shouldReduceMotion
                                        ? undefined
                                        : { opacity: 0, y: -8 }
                                }
                                transition={pageTransition}
                            >
                                <div className="auth-heading">
                                    <span className="eyebrow">
                                        {mode === "login"
                                            ? "WELCOME BACK"
                                            : "GET STARTED"}
                                    </span>

                                    <h2>
                                        {mode === "login"
                                            ? "Good to see you."
                                            : "Create your account."}
                                    </h2>

                                    <p>
                                        {mode === "login"
                                            ? "Sign in using your university email address."
                                            : "Register with your university and personal contact details."}
                                    </p>
                                </div>

                                <div className="auth-tabs">
                                    <button
                                        type="button"
                                        className={
                                            mode === "login"
                                                ? "auth-tab active"
                                                : "auth-tab"
                                        }
                                        onClick={() => changeMode("login")}
                                    >
                                        Sign in
                                    </button>

                                    <button
                                        type="button"
                                        className={
                                            mode === "register"
                                                ? "auth-tab active"
                                                : "auth-tab"
                                        }
                                        onClick={() => changeMode("register")}
                                    >
                                        Create account
                                    </button>
                                </div>

                                <form
                                    className="auth-form"
                                    onSubmit={handleSubmit}
                                >
                                    {mode === "register" && (
                                        <>
                                            <div className="form-field">
                                                <label htmlFor="fullName">
                                                    Full name
                                                </label>

                                                <div className="input-wrapper">
                                                    <UserRound
                                                        size={18}
                                                        className="input-icon"
                                                    />

                                                    <input
                                                        id="fullName"
                                                        type="text"
                                                        placeholder="Your full name"
                                                        value={fullName}
                                                        onChange={(event) =>
                                                            setFullName(event.target.value)
                                                        }
                                                        autoComplete="name"
                                                        required
                                                    />
                                                </div>
                                            </div>

                                            <div className="form-field">
                                                <label htmlFor="studentNumber">
                                                    University student number
                                                </label>

                                                <div className="input-wrapper">
                                                    <UserRound
                                                        size={18}
                                                        className="input-icon"
                                                    />

                                                    <input
                                                        id="studentNumber"
                                                        type="text"
                                                        placeholder="Enter your student number"
                                                        value={studentNumber}
                                                        onChange={(event) =>
                                                            setStudentNumber(event.target.value)
                                                        }
                                                        autoComplete="off"
                                                        maxLength={32}
                                                        required
                                                    />
                                                </div>
                                            </div>

                                            <div className="form-field">
                                                <label htmlFor="universityEmail">
                                                    University email address
                                                </label>

                                                <div className="input-wrapper">
                                                    <Mail
                                                        size={18}
                                                        className="input-icon"
                                                    />

                                                    <input
                                                        id="universityEmail"
                                                        type="email"
                                                        placeholder="name@university.ac.za"
                                                        value={universityEmail}
                                                        onChange={(event) =>
                                                            setUniversityEmail(event.target.value)
                                                        }
                                                        autoComplete="email"
                                                        required
                                                    />
                                                </div>

                                                <p className="form-hint">
                                                    This address will be used to sign in and verify your Fixi account.
                                                </p>
                                            </div>

                                            <div className="form-field">
                                                <label htmlFor="personalEmail">
                                                    Personal email address
                                                </label>

                                                <div className="input-wrapper">
                                                    <Mail
                                                        size={18}
                                                        className="input-icon"
                                                    />

                                                    <input
                                                        id="personalEmail"
                                                        type="email"
                                                        placeholder="you@example.com"
                                                        value={personalEmail}
                                                        onChange={(event) =>
                                                            setPersonalEmail(event.target.value)
                                                        }
                                                        autoComplete="email"
                                                        required
                                                    />
                                                </div>

                                                <p className="form-hint">
                                                    Used as an alternative contact address.
                                                </p>
                                            </div>
                                        </>
                                    )}

                                    {mode === "login" && (
                                        <div className="form-field">
                                            <label htmlFor="universityEmail">
                                                University email address
                                            </label>

                                            <div className="input-wrapper">
                                                <Mail
                                                    size={18}
                                                    className="input-icon"
                                                />

                                                <input
                                                    id="universityEmail"
                                                    type="email"
                                                    placeholder="name@university.ac.za"
                                                    value={universityEmail}
                                                    onChange={(event) =>
                                                        setUniversityEmail(event.target.value)
                                                    }
                                                    autoComplete="email"
                                                    required
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="form-field">
                                        <label htmlFor="password">
                                            Password
                                        </label>

                                        <div className="input-wrapper">
                                            <LockKeyhole
                                                size={18}
                                                className="input-icon"
                                            />

                                            <input
                                                id="password"
                                                type={
                                                    showPassword
                                                        ? "text"
                                                        : "password"
                                                }
                                                placeholder="Enter your password"
                                                value={password}
                                                onChange={(event) =>
                                                    setPassword(event.target.value)
                                                }
                                                autoComplete={
                                                    mode === "login"
                                                        ? "current-password"
                                                        : "new-password"
                                                }
                                                required
                                            />

                                            <button
                                                type="button"
                                                className="password-toggle"
                                                onClick={() =>
                                                    setShowPassword(!showPassword)
                                                }
                                                aria-label={
                                                    showPassword
                                                        ? "Hide password"
                                                        : "Show password"
                                                }
                                            >
                                                {showPassword ? (
                                                    <EyeOff size={18} />
                                                ) : (
                                                    <Eye size={18} />
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {mode === "register" && (
                                        <div className="form-field">
                                            <label htmlFor="confirmPassword">
                                                Confirm password
                                            </label>

                                            <div className="input-wrapper">
                                                <LockKeyhole
                                                    size={18}
                                                    className="input-icon"
                                                />

                                                <input
                                                    id="confirmPassword"
                                                    type={
                                                        showConfirmPassword
                                                            ? "text"
                                                            : "password"
                                                    }
                                                    placeholder="Confirm your password"
                                                    value={confirmPassword}
                                                    onChange={(event) =>
                                                        setConfirmPassword(event.target.value)
                                                    }
                                                    autoComplete="new-password"
                                                    required
                                                />

                                                <button
                                                    type="button"
                                                    className="password-toggle"
                                                    onClick={() =>
                                                        setShowConfirmPassword(!showConfirmPassword)
                                                    }
                                                    aria-label={
                                                        showConfirmPassword
                                                            ? "Hide password"
                                                            : "Show password"
                                                    }
                                                >
                                                    {showConfirmPassword ? (
                                                        <EyeOff size={18} />
                                                    ) : (
                                                        <Eye size={18} />
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {mode === "register" && (
                                        <p className="form-hint">
                                            Use at least 8 characters for your password. Your student number is required for residence membership verification.
                                        </p>
                                    )}

                                    {error && (
                                        <div
                                            className="message message-error"
                                            role="alert"
                                        >
                                            <span>{error}</span>
                                        </div>
                                    )}

                                    {notice && (
                                        <div
                                            className="message message-success"
                                            role="status"
                                        >
                                            <CheckCircle2 size={17} />
                                            <span>{notice}</span>
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        className="primary-button"
                                        disabled={submitting}
                                    >
                                        {submitting ? (
                                            <>
                                                <span className="button-spinner" />
                                                Please wait...
                                            </>
                                        ) : (
                                            <>
                                                {mode === "login"
                                                    ? "Sign in"
                                                    : "Create account"}
                                                <ArrowRight size={18} />
                                            </>
                                        )}
                                    </button>
                                </form>

                                <p className="auth-switch">
                                    {mode === "login"
                                        ? "Don't have an account?"
                                        : "Already have an account?"}

                                    <button
                                        type="button"
                                        onClick={() =>
                                            changeMode(
                                                mode === "login"
                                                    ? "register"
                                                    : "login",
                                            )
                                        }
                                    >
                                        {mode === "login"
                                            ? "Create one"
                                            : "Sign in"}
                                    </button>
                                </p>

                                <div className="security-note">
                                    <ShieldCheck size={17} />
                                    <span>
                                        Your account information is securely managed.
                                    </span>
                                </div>
                            </motion.div>
                        )}

                        {user && !isVerified && (
                            <motion.div
                                key="verification"
                                className="auth-view state-view"
                                initial={
                                    shouldReduceMotion
                                        ? false
                                        : { opacity: 0, y: 12 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={pageTransition}
                            >
                                <div className="state-icon verification-icon">
                                    <Mail size={30} />
                                </div>

                                <span className="eyebrow">
                                    ONE MORE STEP
                                </span>

                                <h2>Verify your university email.</h2>

                                <p>
                                    Before creating your Fixi profile, you must verify that you control your university email address.
                                </p>

                                <div className="verification-email">
                                    <Mail size={18} />
                                    <span>
                                        {user.email ?? "Your university email address"}
                                    </span>
                                </div>

                                <div className="state-instructions">
                                    <div className="instruction-item">
                                        <span className="instruction-number">
                                            01
                                        </span>
                                        <p>
                                            Open the verification link generated for your university email.
                                        </p>
                                    </div>

                                    <div className="instruction-item">
                                        <span className="instruction-number">
                                            02
                                        </span>
                                        <p>
                                            Complete email verification.
                                        </p>
                                    </div>

                                    <div className="instruction-item">
                                        <span className="instruction-number">
                                            03
                                        </span>
                                        <p>
                                            Return here and check your verification status.
                                        </p>
                                    </div>
                                </div>

                                {error && (
                                    <div
                                        className="message message-error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                {notice && (
                                    <div
                                        className="message message-success"
                                        role="status"
                                    >
                                        <CheckCircle2 size={17} />
                                        {notice}
                                    </div>
                                )}

                                <button
                                    type="button"
                                    className="primary-button"
                                    onClick={handleCheckVerification}
                                    disabled={checkingVerification}
                                >
                                    {checkingVerification ? (
                                        <>
                                            <span className="button-spinner" />
                                            Checking...
                                        </>
                                    ) : (
                                        <>
                                            I've verified my university email
                                            <Check size={18} />
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={handleResendVerification}
                                    disabled={resending}
                                >
                                    <RefreshCw size={16} />
                                    {resending
                                        ? "Generating link..."
                                        : "Generate another verification link"}
                                </button>

                                <button
                                    type="button"
                                    className="text-button"
                                    onClick={handleLogout}
                                >
                                    Sign out and use another account
                                </button>

                                <div className="security-note">
                                    <ShieldCheck size={17} />
                                    <span>
                                        Residence access is granted separately through approved membership or an invitation.
                                    </span>
                                </div>
                            </motion.div>
                        )}

                        {user && isVerified && (
                            <motion.div
                                key="welcome"
                                className="auth-view state-view"
                                initial={
                                    shouldReduceMotion
                                        ? false
                                        : { opacity: 0, y: 12 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={pageTransition}
                            >
                                <div className="state-icon success-icon">
                                    <CheckCircle2 size={32} />
                                </div>

                                <span className="eyebrow">
                                    UNIVERSITY EMAIL VERIFIED
                                </span>

                                <h2>
                                    {profile
                                        ? "Profile ready."
                                        : "One last step."}
                                </h2>

                                <p>
                                    {profile
                                        ? "Your Fixi account profile is saved. Your residence access will depend on an approved House Community application or a valid Block Leader invitation."
                                        : "Your university email has been verified. Complete your Fixi profile to continue."}
                                </p>

                                <div className="account-card">
                                    <div className="account-avatar">
                                        {user.displayName
                                            ?.charAt(0)
                                            .toUpperCase() ?? "F"}
                                    </div>

                                    <div className="account-details">
                                        <strong>
                                            {user.displayName ?? "Fixi user"}
                                        </strong>

                                        <span>{user.email}</span>
                                    </div>

                                    <span className="verified-indicator">
                                        <Check size={14} />
                                    </span>
                                </div>

                                {!profile && !profileLookupError && (
                                    <div className="form-field">
                                        <label htmlFor="verifiedStudentNumber">
                                            University student number
                                        </label>

                                        <div className="input-wrapper">
                                            <UserRound
                                                size={18}
                                                className="input-icon"
                                            />

                                            <input
                                                id="verifiedStudentNumber"
                                                type="text"
                                                placeholder="Enter your student number"
                                                value={studentNumber}
                                                onChange={(event) =>
                                                    setStudentNumber(event.target.value)
                                                }
                                                maxLength={32}
                                                required
                                            />
                                        </div>

                                        <label htmlFor="verifiedPersonalEmail">
                                            Personal email address
                                        </label>

                                        <div className="input-wrapper">
                                            <Mail
                                                size={18}
                                                className="input-icon"
                                            />

                                            <input
                                                id="verifiedPersonalEmail"
                                                type="email"
                                                placeholder="you@example.com"
                                                value={personalEmail}
                                                onChange={(event) =>
                                                    setPersonalEmail(event.target.value)
                                                }
                                                required
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="access-notice">
                                    <ShieldCheck size={20} />

                                    <div>
                                        <strong>
                                            Residence access is separate
                                        </strong>

                                        <p>
                                            Verified email and profile creation do not automatically grant residence access. Access requires an approved House Community application or a valid Block Leader invitation.
                                        </p>
                                    </div>
                                </div>

                                {profileLookupError && (
                                    <div
                                        className="message message-error"
                                        role="alert"
                                    >
                                        <span>{profileLookupError}</span>
                                    </div>
                                )}

                                {profileLookupError && (
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={retryProfileLookup}
                                        disabled={profileLoading}
                                    >
                                        <RefreshCw size={16} />
                                        {profileLoading
                                            ? "Checking..."
                                            : "Try again"}
                                    </button>
                                )}

                                {error && (
                                    <div
                                        className="message message-error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                {notice && (
                                    <div
                                        className="message message-success"
                                        role="status"
                                    >
                                        <CheckCircle2 size={17} />
                                        {notice}
                                    </div>
                                )}

                                {!profile && !profileLookupError && (
                                    <button
                                        type="button"
                                        className="primary-button"
                                        onClick={handleCreateProfile}
                                        disabled={profileCreating}
                                    >
                                        {profileCreating ? (
                                            <>
                                                <span className="button-spinner" />
                                                Creating profile...
                                            </>
                                        ) : (
                                            <>
                                                Create my Fixi profile
                                                <ArrowRight size={18} />
                                            </>
                                        )}
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={handleLogout}
                                >
                                    <LogOut size={17} />
                                    Sign out
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                <footer className="auth-footer">
                    <span>
                        © {new Date().getFullYear()} Fixi
                    </span>

                    <span className="footer-divider">·</span>

                    <span>Keep calm. Get Fixi.</span>
                </footer>
            </section>
        </main>
    );
}

export default App;
