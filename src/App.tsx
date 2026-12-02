
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    ClipboardList,
    Clock3,
    Home,
    LogOut,
    Plus,
    RefreshCw,
    ShieldCheck,
    Wrench,
    X,
} from "lucide-react";
import FixiLogo from "./components/brand/FixiLogo";
import maintenanceVideo from "./assets/fixi-maintenance-in-motion.mp4";
import { auth } from "./lib/firebase/firebase";
import {
    createReport,
    loadAccess,
    loadBlocks,
    loginAccount,
    logoutAccount,
    subscribeToReports,
    updateReportStatus,
    verifyReport,
    type FixiProfile,
    type Membership,
    type Report,
} from "./features/fixi/auth/authService";
import "./App.css";

type Access = {
    profile: FixiProfile;
    membership: Membership;
    residenceName: string;
};

type Block = {
    id: string;
    name: string;
};

type DashboardView = "overview" | "reports";

const categories = [
    "PLUMBING",
    "ELECTRICAL",
    "FURNITURE",
    "STRUCTURAL",
    "CLEANING",
    "SECURITY",
    "OTHER",
];

function messageFor(error: unknown): string {
    const code = error instanceof Error ? error.message : "";

    const messages: Record<string, string> = {
        "auth/invalid-credential":
            "The university email or password is incorrect.",
        "auth/user-not-found":
            "The university email or password is incorrect.",
        "auth/too-many-requests":
            "Too many attempts. Please wait and try again.",
        "auth/network-request-failed":
            "Network error. Check your connection and try again.",
        EMAIL_NOT_VERIFIED:
            "Your university email must be verified before you can use Fixi.",
        PROFILE_NOT_PROVISIONED:
            "Your account has not been provisioned for Fixi. Ask your House Community contact to check your access.",
        ACCOUNT_NOT_ACTIVE:
            "Your Fixi account is not active. Contact the platform administrator.",
        MEMBERSHIP_NOT_FOUND:
            "No approved House Community or Block Leader membership was found for this account.",
        MEMBERSHIP_NOT_ACTIVE:
            "Your residence membership is not active.",
        RESIDENCE_NOT_ACTIVE:
            "This residence is not currently active on Fixi.",
        ONLY_BLOCK_LEADERS_CAN_SUBMIT:
            "Only an assigned Block Leader can submit a maintenance report.",
        "permission-denied":
            "Your account does not have permission to perform that action.",
    };

    return messages[code] ?? "Something went wrong. Please try again.";
}

function statusLabel(status: Report["status"]): string {
    return status.replaceAll("_", " ");
}

function App() {
    const [user, setUser] = useState<User | null>(null);
    const [authLoading, setAuthLoading] = useState(true);

    const [access, setAccess] = useState<Access | null>(null);
    const [accessLoading, setAccessLoading] = useState(false);
    const [accessError, setAccessError] = useState("");

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loginBusy, setLoginBusy] = useState(false);

    const [reports, setReports] = useState<Report[]>([]);
    const [blocks, setBlocks] = useState<Block[]>([]);

    const [activeView, setActiveView] =
        useState<DashboardView>("overview");
    const [selectedStatus, setSelectedStatus] = useState("ALL");
    const [selectedReport, setSelectedReport] =
        useState<Report | null>(null);

    const [formOpen, setFormOpen] = useState(false);
    const [busyReport, setBusyReport] = useState("");
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");

    const [formError, setFormError] = useState("");
    const [savingReport, setSavingReport] = useState(false);

    const [form, setForm] = useState({
        title: "",
        description: "",
        category: "PLUMBING",
        locationDescription: "",
        priority: "NORMAL" as "NORMAL" | "URGENT",
    });

    // Firebase authentication listener.
    useEffect(() => {
        return onAuthStateChanged(auth, (current) => {
            setUser(current);
            setAuthLoading(false);
            setAccess(null);
            setReports([]);
            setBlocks([]);
            setSelectedReport(null);
            setSelectedStatus("ALL");
            setActiveView("overview");
            setActionError("");
            setActionSuccess("");
        });
    }, []);

    // Load the user's approved Fixi profile and membership.
    useEffect(() => {
        let alive = true;

        if (!user) {
            setAccess(null);
            setAccessError("");
            setAccessLoading(false);
            return;
        }

        setAccessLoading(true);
        setAccessError("");

        loadAccess(user)
            .then((result) => {
                if (alive) {
                    setAccess(result);
                }
            })
            .catch((error: unknown) => {
                if (alive) {
                    setAccessError(messageFor(error));
                }
            })
            .finally(() => {
                if (alive) {
                    setAccessLoading(false);
                }
            });

        return () => {
            alive = false;
        };
    }, [user?.uid]);

    // Subscribe to reports permitted for the user's membership.
    useEffect(() => {
        if (!access || !user) return;

        let alive = true;

        const unsubscribe = subscribeToReports(
            access.profile.residenceId,
            access.membership,
            (nextReports) => {
                if (alive) {
                    setReports(nextReports);

                    setSelectedReport((current) => {
                        if (!current) return null;
                        return (
                            nextReports.find(
                                (report) => report.id === current.id,
                            ) ?? null
                        );
                    });
                }
            },
            (error) => {
                if (alive) {
                    setActionError(messageFor(error));
                }
            },
        );

        if (access.membership.role === "HOUSE_COMMUNITY") {
            loadBlocks(access.profile.residenceId)
                .then((result) => {
                    if (alive) setBlocks(result);
                })
                .catch(() => {
                    if (alive) setBlocks([]);
                });
        } else if (access.membership.blockId) {
            setBlocks([
                {
                    id: access.membership.blockId,
                    name: access.membership.blockId,
                },
            ]);
        }

        return () => {
            alive = false;
            unsubscribe();
        };
    }, [
        access?.profile.residenceId,
        access?.membership.role,
        access?.membership.blockId,
        user?.uid,
    ]);

    const isHC = access?.membership.role === "HOUSE_COMMUNITY";
    const isOfficeBearer =
        access?.membership.memberType === "OFFICE_BEARER";

    const visibleReports = useMemo(() => {
        if (selectedStatus === "ALL") return reports;

        return reports.filter(
            (report) => report.status === selectedStatus,
        );
    }, [reports, selectedStatus]);

    const openCount = reports.filter(
        (report) => report.status !== "RESOLVED",
    ).length;

    const awaitingCount = reports.filter(
        (report) => report.status === "AWAITING_VERIFICATION",
    ).length;

    async function handleLogin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setLoginBusy(true);
        setAccessError("");

        try {
            await loginAccount(email.trim(), password);
            setPassword("");
        } catch (error) {
            setAccessError(messageFor(error));
        } finally {
            setLoginBusy(false);
        }
    }

    async function handleCreateReport(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (!user || !access) return;

        setSavingReport(true);
        setFormError("");

        try {
            await createReport(
                access.profile.residenceId,
                user,
                access.profile,
                access.membership,
                {
                    ...form,
                    blockId: access.membership.blockId ?? "",
                },
            );

            setForm({
                title: "",
                description: "",
                category: "PLUMBING",
                locationDescription: "",
                priority: "NORMAL",
            });

            setFormOpen(false);
            setActionSuccess("Your maintenance report was submitted.");
            setActiveView("reports");
        } catch (error) {
            setFormError(messageFor(error));
        } finally {
            setSavingReport(false);
        }
    }

    async function runReportAction(
        report: Report,
        action: () => Promise<void>,
        successMessage: string,
    ) {
        setBusyReport(report.id);
        setActionError("");
        setActionSuccess("");

        try {
            await action();
            setActionSuccess(successMessage);
        } catch (error) {
            setActionError(messageFor(error));
        } finally {
            setBusyReport("");
        }
    }

    async function handleLogout() {
        await logoutAccount();

        setAccess(null);
        setReports([]);
        setBlocks([]);
        setPassword("");
        setSelectedReport(null);
        setActiveView("overview");
        setSelectedStatus("ALL");
    }

    function closeReportDetails() {
        setSelectedReport(null);
    }

    if (authLoading || (user && accessLoading)) {
        return (
            <main className="app-loading">
                <FixiLogo />
                <span className="spinner" />
                <p>Preparing your Fixi workspace…</p>
            </main>
        );
    }

    if (!user) {
        return (
            <main className="login-shell">
                <section className="login-brand">
                    <video
                        className="login-brand-video"
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="auto"
                        aria-hidden="true"
                    >
                        <source
                            src={maintenanceVideo}
                            type="video/mp4"
                        />
                    </video>

                    <FixiLogo light />

                    <div className="login-brand-copy">
                        <span className="eyebrow">
                            RESIDENCE CARE PLATFORM
                        </span>
                        <h1>
                            Residence care.
                            <br />
                            <em>Without the run-around.</em>
                        </h1>
                        <p>
                            A shared place for residence leaders to report
                            maintenance issues, follow progress and close
                            the loop.
                        </p>
                    </div>

                    <div className="login-foot">
                        Keep calm. Get Fixi.
                    </div>
                </section>

                <section className="login-panel">
                    <div className="login-panel-inner">
                        <FixiLogo />

                        <span className="eyebrow">MEMBER ACCESS</span>
                        <h2>Welcome back.</h2>

                        <p className="muted">
                            Sign in with your verified university email.
                            Fixi access is limited to approved House
                            Community members and invited Block Leaders.
                        </p>

                        <form
                            className="login-form"
                            onSubmit={handleLogin}
                        >
                            <label>
                                University email
                                <input
                                    type="email"
                                    autoComplete="username"
                                    value={email}
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                    placeholder="name@university.ac.za"
                                    required
                                />
                            </label>

                            <label>
                                Password
                                <input
                                    type="password"
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(event) =>
                                        setPassword(event.target.value)
                                    }
                                    placeholder="Your password"
                                    required
                                />
                            </label>

                            {accessError && (
                                <div className="notice error">
                                    <AlertCircle size={17} />
                                    {accessError}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="btn primary"
                                disabled={loginBusy}
                            >
                                {loginBusy
                                    ? "Signing in…"
                                    : "Sign in to Fixi"}
                                <ArrowRight size={17} />
                            </button>
                        </form>

                        <div className="login-security">
                            <ShieldCheck size={18} />
                            <span>
                                No public registration. Accounts are
                                provisioned after membership approval.
                            </span>
                        </div>
                    </div>
                </section>
            </main>
        );
    }

    if (!access) {
        return (
            <main className="access-denied">
                <FixiLogo />
                <div className="denied-icon">
                    <ShieldCheck size={30} />
                </div>
                <h1>Access not available</h1>
                <p>
                    {accessError ||
                        "We could not confirm your approved residence membership."}
                </p>
                <button
                    type="button"
                    className="btn primary"
                    onClick={handleLogout}
                >
                    <LogOut size={17} />
                    Sign out
                </button>
            </main>
        );
    }

    return (
        <main className="workspace">
            <aside className="sidebar">
                <div className="sidebar-logo">
                    <FixiLogo />
                </div>

                <div className="side-label">WORKSPACE</div>

                <button
                    type="button"
                    className={`side-link ${activeView === "overview" ? "active" : ""
                        }`}
                    onClick={() => {
                        setActiveView("overview");
                        setActionError("");
                    }}
                >
                    <Home size={18} />
                    <span>Overview</span>
                </button>

                <button
                    type="button"
                    className={`side-link ${activeView === "reports" ? "active" : ""
                        }`}
                    onClick={() => {
                        setActiveView("reports");
                        setActionError("");
                    }}
                >
                    <ClipboardList size={18} />
                    <span>Maintenance reports</span>
                </button>

                <div className="sidebar-bottom">
                    <div className="profile-mini">
                        <div className="avatar">
                            {access.profile.fullName
                                .charAt(0)
                                .toUpperCase()}
                        </div>
                        <div>
                            <strong>{access.profile.fullName}</strong>
                            <span>
                                {isHC ? "House Community" : "Block Leader"}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="logout-button"
                        onClick={handleLogout}
                    >
                        <LogOut size={17} />
                        Sign out
                    </button>
                </div>
            </aside>

            <section className="main-area">
                <header className="topbar">
                    <div>
                        <span className="eyebrow">
                            RESIDENCE WORKSPACE
                        </span>
                        <h1>{access.residenceName}</h1>
                    </div>

                    <div className="role-pill">
                        <ShieldCheck size={15} />
                        {isHC
                            ? isOfficeBearer
                                ? "HC · Office Bearer"
                                : "HC · Subcommittee"
                            : `Block Leader · ${blocks[0]?.name ?? "Assigned block"
                            }`}
                    </div>
                </header>

                <div className="content-wrap">
                    <div className="welcome-row">
                        <div>
                            <h2>
                                {activeView === "reports"
                                    ? "Maintenance reports"
                                    : isHC
                                        ? "Residence overview"
                                        : "Your block overview"}
                            </h2>
                            <p>
                                {activeView === "reports"
                                    ? "Open a report to view its details and available actions."
                                    : isHC
                                        ? "Monitor maintenance across every block and coordinate follow-ups."
                                        : "Report issues in your assigned block and follow each update."}
                            </p>
                        </div>

                        {!isHC && (
                            <button
                                type="button"
                                className="btn primary"
                                onClick={() => {
                                    setFormError("");
                                    setFormOpen(true);
                                }}
                            >
                                <Plus size={18} />
                                New report
                            </button>
                        )}
                    </div>

                    {actionError && (
                        <div className="notice error">
                            <AlertCircle size={17} />
                            {actionError}
                            <button
                                type="button"
                                onClick={() => setActionError("")}
                                aria-label="Dismiss"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    )}

                    {actionSuccess && (
                        <div className="notice success">
                            <CheckCircle2 size={17} />
                            {actionSuccess}
                            <button
                                type="button"
                                onClick={() => setActionSuccess("")}
                                aria-label="Dismiss"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    )}

                    {activeView === "overview" && (
                        <>
                            <div className="stats-grid">
                                <article className="stat-card">
                                    <div className="stat-icon">
                                        <ClipboardList size={19} />
                                    </div>
                                    <span>Total reports</span>
                                    <strong>{reports.length}</strong>
                                </article>

                                <article className="stat-card">
                                    <div className="stat-icon amber">
                                        <Clock3 size={19} />
                                    </div>
                                    <span>Open reports</span>
                                    <strong>{openCount}</strong>
                                </article>

                                <article className="stat-card">
                                    <div className="stat-icon blue">
                                        <Wrench size={19} />
                                    </div>
                                    <span>Awaiting verification</span>
                                    <strong>{awaitingCount}</strong>
                                </article>
                            </div>

                            <section className="overview-panel">
                                <div>
                                    <div className="stat-icon">
                                        <ClipboardList size={20} />
                                    </div>
                                    <h3>Maintenance reports</h3>
                                    <p>
                                        {reports.length === 0
                                            ? "There are no maintenance reports yet."
                                            : `${reports.length} report(s) are available in your workspace.`}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => {
                                        setSelectedStatus("ALL");
                                        setActiveView("reports");
                                    }}
                                >
                                    View reports
                                    <ArrowRight size={16} />
                                </button>
                            </section>
                        </>
                    )}

                    {activeView === "reports" && (
                        <section className="reports-section">
                            <div className="section-heading">
                                <div>
                                    <h3>Maintenance reports</h3>
                                    <p>
                                        {isHC
                                            ? "All blocks in this residence"
                                            : `Assigned block: ${blocks[0]?.name ?? "—"
                                            }`}
                                    </p>
                                </div>

                                <select
                                    value={selectedStatus}
                                    onChange={(event) =>
                                        setSelectedStatus(event.target.value)
                                    }
                                    aria-label="Filter reports by status"
                                >
                                    <option value="ALL">All statuses</option>
                                    {[
                                        "SUBMITTED",
                                        "ACKNOWLEDGED",
                                        "IN_PROGRESS",
                                        "AWAITING_VERIFICATION",
                                        "RESOLVED",
                                        "REOPENED",
                                    ].map((status) => (
                                        <option
                                            key={status}
                                            value={status}
                                        >
                                            {statusLabel(
                                                status as Report["status"],
                                            )}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {visibleReports.length === 0 ? (
                                <div className="empty-state">
                                    <div>
                                        <ClipboardList size={25} />
                                    </div>
                                    <h4>No reports to show</h4>
                                    <p>
                                        {reports.length === 0
                                            ? "New maintenance reports will appear here when submitted."
                                            : "Try selecting a different status filter."}
                                    </p>
                                </div>
                            ) : (
                                <div className="report-list">
                                    {visibleReports.map((report) => (
                                        <article
                                            className="report-card"
                                            key={report.id}
                                        >
                                            <div className="report-main">
                                                <div className="report-title-row">
                                                    <span
                                                        className={`status status-${report.status.toLowerCase()}`}
                                                    >
                                                        {statusLabel(
                                                            report.status,
                                                        )}
                                                    </span>

                                                    {report.priority ===
                                                        "URGENT" && (
                                                            <span className="priority">
                                                                URGENT
                                                            </span>
                                                        )}
                                                </div>

                                                <h4>{report.title}</h4>
                                                <p>{report.description}</p>

                                                <div className="report-meta">
                                                    <span>
                                                        {report.category}
                                                    </span>
                                                    <span>
                                                        {
                                                            report.locationDescription
                                                        }
                                                    </span>
                                                    <span>
                                                        {report.submitterName}
                                                    </span>
                                                </div>

                                                {report.blockLeaderVerification ===
                                                    "RECURRENCE_FLAGGED" && (
                                                        <div className="recurrence-note">
                                                            <RefreshCw size={15} />
                                                            Block Leader flagged
                                                            this issue as recurring.
                                                        </div>
                                                    )}

                                                {report.blockLeaderVerification ===
                                                    "CONFIRMED" && (
                                                        <div className="verified-note">
                                                            <CheckCircle2 size={15} />
                                                            Block Leader confirmed
                                                            the repair.
                                                        </div>
                                                    )}
                                            </div>

                                            <div className="report-actions">
                                                <button
                                                    type="button"
                                                    className="btn small"
                                                    onClick={() =>
                                                        setSelectedReport(
                                                            report,
                                                        )
                                                    }
                                                >
                                                    View details
                                                </button>

                                                {isHC &&
                                                    report.status ===
                                                    "SUBMITTED" && (
                                                        <button
                                                            type="button"
                                                            className="btn small"
                                                            disabled={
                                                                busyReport ===
                                                                report.id
                                                            }
                                                            onClick={() =>
                                                                runReportAction(
                                                                    report,
                                                                    () =>
                                                                        updateReportStatus(
                                                                            access.profile.residenceId,
                                                                            report.id,
                                                                            "ACKNOWLEDGED",
                                                                            user.uid,
                                                                        ),
                                                                    "Report acknowledged.",
                                                                )
                                                            }
                                                        >
                                                            Acknowledge
                                                        </button>
                                                    )}

                                                {isHC &&
                                                    [
                                                        "ACKNOWLEDGED",
                                                        "IN_PROGRESS",
                                                    ].includes(
                                                        report.status,
                                                    ) && (
                                                        <button
                                                            type="button"
                                                            className="btn small"
                                                            disabled={
                                                                busyReport ===
                                                                report.id
                                                            }
                                                            onClick={() =>
                                                                runReportAction(
                                                                    report,
                                                                    () =>
                                                                        updateReportStatus(
                                                                            access.profile.residenceId,
                                                                            report.id,
                                                                            report.status ===
                                                                                "ACKNOWLEDGED"
                                                                                ? "IN_PROGRESS"
                                                                                : "AWAITING_VERIFICATION",
                                                                            user.uid,
                                                                        ),
                                                                    report.status ===
                                                                        "ACKNOWLEDGED"
                                                                        ? "Report marked as in progress."
                                                                        : "Verification requested from the Block Leader.",
                                                                )
                                                            }
                                                        >
                                                            {report.status ===
                                                                "ACKNOWLEDGED"
                                                                ? "Mark in progress"
                                                                : "Request verification"}
                                                        </button>
                                                    )}

                                                {!isHC &&
                                                    report.status ===
                                                    "AWAITING_VERIFICATION" &&
                                                    report.blockLeaderVerification ===
                                                    "PENDING" && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="btn small"
                                                                disabled={
                                                                    busyReport ===
                                                                    report.id
                                                                }
                                                                onClick={() =>
                                                                    runReportAction(
                                                                        report,
                                                                        () =>
                                                                            verifyReport(
                                                                                access.profile.residenceId,
                                                                                report.id,
                                                                                "CONFIRMED",
                                                                            ),
                                                                        "Repair confirmation submitted to the House Community.",
                                                                    )
                                                                }
                                                            >
                                                                Confirm repair
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="btn small secondary"
                                                                disabled={
                                                                    busyReport ===
                                                                    report.id
                                                                }
                                                                onClick={() =>
                                                                    runReportAction(
                                                                        report,
                                                                        () =>
                                                                            verifyReport(
                                                                                access.profile.residenceId,
                                                                                report.id,
                                                                                "RECURRENCE_FLAGGED",
                                                                            ),
                                                                        "Recurrence flagged and sent to the House Community.",
                                                                    )
                                                                }
                                                            >
                                                                Flag recurrence
                                                            </button>
                                                        </>
                                                    )}

                                                {isHC &&
                                                    isOfficeBearer &&
                                                    report.status ===
                                                    "AWAITING_VERIFICATION" &&
                                                    report.blockLeaderVerification ===
                                                    "CONFIRMED" && (
                                                        <button
                                                            type="button"
                                                            className="btn small"
                                                            disabled={
                                                                busyReport ===
                                                                report.id
                                                            }
                                                            onClick={() =>
                                                                runReportAction(
                                                                    report,
                                                                    () =>
                                                                        updateReportStatus(
                                                                            access.profile.residenceId,
                                                                            report.id,
                                                                            "RESOLVED",
                                                                            user.uid,
                                                                        ),
                                                                    "Report closed successfully.",
                                                                )
                                                            }
                                                        >
                                                            Close report
                                                        </button>
                                                    )}

                                                {isHC &&
                                                    report.status ===
                                                    "AWAITING_VERIFICATION" &&
                                                    report.blockLeaderVerification ===
                                                    "RECURRENCE_FLAGGED" && (
                                                        <button
                                                            type="button"
                                                            className="btn small"
                                                            disabled={
                                                                busyReport ===
                                                                report.id
                                                            }
                                                            onClick={() =>
                                                                runReportAction(
                                                                    report,
                                                                    () =>
                                                                        updateReportStatus(
                                                                            access.profile.residenceId,
                                                                            report.id,
                                                                            "REOPENED",
                                                                            user.uid,
                                                                        ),
                                                                    "Report reopened for further action.",
                                                                )
                                                            }
                                                        >
                                                            Reopen report
                                                        </button>
                                                    )}

                                                {busyReport === report.id && (
                                                    <span className="mini-spinner" />
                                                )}
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    <footer className="workspace-footer">
                        Keep calm. Get Fixi.
                        <span>Residence maintenance coordination</span>
                    </footer>
                </div>
            </section>

            {selectedReport && (
                <div
                    className="modal-backdrop"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeReportDetails();
                        }
                    }}
                >
                    <section
                        className="modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="report-detail-title"
                    >
                        <div className="modal-head">
                            <div>
                                <span className="eyebrow">
                                    REPORT DETAILS
                                </span>
                                <h2 id="report-detail-title">
                                    {selectedReport.title}
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="icon-button"
                                onClick={closeReportDetails}
                                aria-label="Close report details"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="report-detail-content">
                            <div className="report-detail-status">
                                <span
                                    className={`status status-${selectedReport.status.toLowerCase()}`}
                                >
                                    {statusLabel(selectedReport.status)}
                                </span>

                                {selectedReport.priority === "URGENT" && (
                                    <span className="priority">
                                        URGENT
                                    </span>
                                )}
                            </div>

                            <p>
                                <strong>Category:</strong>{" "}
                                {selectedReport.category}
                            </p>

                            <p>
                                <strong>Location:</strong>{" "}
                                {selectedReport.locationDescription}
                            </p>

                            <p>
                                <strong>Submitted by:</strong>{" "}
                                {selectedReport.submitterName}
                            </p>

                            <div className="report-detail-description">
                                <strong>Description</strong>
                                <p>{selectedReport.description}</p>
                            </div>

                            {selectedReport.blockLeaderVerification ===
                                "CONFIRMED" && (
                                    <div className="verified-note">
                                        <CheckCircle2 size={15} />
                                        Block Leader confirmed the repair.
                                    </div>
                                )}

                            {selectedReport.blockLeaderVerification ===
                                "RECURRENCE_FLAGGED" && (
                                    <div className="recurrence-note">
                                        <RefreshCw size={15} />
                                        Block Leader flagged this issue as
                                        recurring.
                                    </div>
                                )}
                        </div>

                        <button
                            type="button"
                            className="btn primary"
                            onClick={closeReportDetails}
                        >
                            Close details
                        </button>
                    </section>
                </div>
            )}

            {formOpen && (
                <div
                    className="modal-backdrop"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setFormOpen(false);
                        }
                    }}
                >
                    <section
                        className="modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="new-report-title"
                    >
                        <div className="modal-head">
                            <div>
                                <span className="eyebrow">
                                    MAINTENANCE
                                </span>
                                <h2 id="new-report-title">
                                    Submit a report
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="icon-button"
                                onClick={() => setFormOpen(false)}
                                aria-label="Close"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form
                            className="report-form"
                            onSubmit={handleCreateReport}
                        >
                            <label>
                                Issue title
                                <input
                                    value={form.title}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            title: event.target.value,
                                        })
                                    }
                                    maxLength={100}
                                    placeholder="e.g. Leaking tap in bathroom"
                                    required
                                />
                            </label>

                            <label>
                                Category
                                <select
                                    value={form.category}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            category: event.target.value,
                                        })
                                    }
                                >
                                    {categories.map((category) => (
                                        <option
                                            key={category}
                                            value={category}
                                        >
                                            {category}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                Exact location
                                <input
                                    value={form.locationDescription}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            locationDescription:
                                                event.target.value,
                                        })
                                    }
                                    maxLength={120}
                                    placeholder="e.g. Room 12, ground-floor bathroom"
                                    required
                                />
                            </label>

                            <label>
                                Description
                                <textarea
                                    value={form.description}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            description: event.target.value,
                                        })
                                    }
                                    rows={4}
                                    maxLength={1500}
                                    placeholder="Describe the issue and any relevant details…"
                                    required
                                />
                            </label>

                            <label>
                                Priority
                                <select
                                    value={form.priority}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            priority: event.target.value as
                                                | "NORMAL"
                                                | "URGENT",
                                        })
                                    }
                                >
                                    <option value="NORMAL">Normal</option>
                                    <option value="URGENT">Urgent</option>
                                </select>
                            </label>

                            {formError && (
                                <div className="notice error">
                                    <AlertCircle size={17} />
                                    {formError}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="btn primary"
                                disabled={savingReport}
                            >
                                {savingReport
                                    ? "Submitting…"
                                    : "Submit maintenance report"}
                                <ArrowRight size={17} />
                            </button>
                        </form>
                    </section>
                </div>
            )}
        </main>
    );
}

export default App;
