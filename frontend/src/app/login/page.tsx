"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Phone } from "lucide-react";
import { useSiteText } from "@/components/site/SiteTextContext";

/** Sign in: the welcome on the left, the sheet on the right. Styles: app/public-site.css (.hm-auth). */
export default function Login() {
    const text = useSiteText("login");
    const router = useRouter();

    const [mobile, setMobile] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            const res = await signIn("credentials", {
                mobile,
                password,
                redirect: false,
            });

            if (res?.error) {
                setError(
                    res.error === "CredentialsSignin"
                        ? "The mobile number or password is incorrect. Please try again."
                        : "We could not sign you in right now. Please try again."
                );
            } else {
                // Get the updated session to check role
                const sessionRes = await fetch('/api/auth/session');
                const session = await sessionRes.json();
                const role = session?.user?.role;

                if (role === 'ADMIN') {
                    router.push("/admin/dashboard");
                } else if (role === 'TEACHER') {
                    router.push("/teacher/dashboard");
                } else if (role === 'PARENT') {
                    router.push("/parent/dashboard");
                } else {
                    router.push("/student/dashboard");
                }
            }
        } catch {
            setError("An error occurred during login.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div data-theme="hum" className="hm">
            <section className="hm-auth">
                <div className="hm-container hm-auth__grid">
                    <div className="hm-auth__intro">
                        <h1>{text.title}</h1>
                        <p className="lead">{text.lead}</p>
                    </div>

                    <div className="hm-auth__sheet">
                        <form className="hm-form" onSubmit={handleSubmit}>
                            {error && (
                                <p className="hm-alert hm-form__wide" role="alert">{error}</p>
                            )}

                            <div className="hm-field hm-form__wide">
                                <label htmlFor="mobile">Mobile Number *</label>
                                <div className="hm-field__wrap">
                                    <Phone aria-hidden />
                                    <input
                                        id="mobile"
                                        name="mobile"
                                        type="tel"
                                        autoComplete="tel-national"
                                        required
                                        value={mobile}
                                        onChange={(e) => setMobile(e.target.value)}
                                        className="hm-input"
                                        placeholder="10-digit number"
                                    />
                                </div>
                            </div>

                            <div className="hm-field hm-form__wide">
                                <label htmlFor="password">Password *</label>
                                <div className="hm-field__wrap">
                                    <Lock aria-hidden />
                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        autoComplete="current-password"
                                        required
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="hm-input"
                                    />
                                </div>
                            </div>

                            <div className="hm-form__wide">
                                <button type="submit" disabled={isLoading} className="hm-btn hm-btn--primary hm-btn--block">
                                    {isLoading ? "Signing in..." : "Sign in"}
                                </button>
                            </div>
                        </form>

                        <p className="hm-or">Or continue with</p>

                        <button
                            type="button"
                            onClick={() => signIn('azure-ad', { callbackUrl: '/dashboard' })}
                            className="hm-btn hm-btn--block"
                        >
                            <svg className="hm-ms" viewBox="0 0 23 23" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                <path fill="#f3f3f3" d="M0 0h23v23H0z"/>
                                <path fill="#f35325" d="M1 1h10v10H1z"/>
                                <path fill="#81bc06" d="M12 1h10v10H12z"/>
                                <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                                <path fill="#ffba08" d="M12 12h10v10H12z"/>
                            </svg>
                            Sign in with Microsoft
                        </button>

                        <p className="hm-auth__foot">
                            Don&apos;t have an account?{" "}
                            <Link href="/register" className="hm-link">Register now</Link>
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
