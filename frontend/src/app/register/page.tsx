'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useSiteText } from '@/components/site/SiteTextContext';
import { User, Phone, Loader2, ArrowRight, BookOpen, Users, GraduationCap, ChevronLeft, Lock, CheckCircle2 } from 'lucide-react';

type Role = 'STUDENT' | 'PARENT' | 'TEACHER' | null;


/** Register: who is joining, then their details. Styles: app/public-site.css (.hm-auth, .hm-roles, .hm-picks). */
export default function RegisterPage() {
    const router = useRouter();
    // The wording is set in the website editor (lib/site-text.ts).
    const text = useSiteText('register');
    const ROLES = [
        { role: 'STUDENT', Icon: GraduationCap, title: text.studentTitle, detail: text.studentDetail },
        { role: 'PARENT', Icon: Users, title: text.parentTitle, detail: text.parentDetail },
        { role: 'TEACHER', Icon: BookOpen, title: text.teacherTitle, detail: text.teacherDetail },
    ] as const;
    const PLANS = [
        { value: 'BATCH', title: text.batchTitle, price: '', detail: text.batchDetail },
        { value: 'FREE', title: text.freeTitle, price: '', detail: text.freeDetail },
        { value: 'MONTHLY', title: text.monthlyTitle, price: text.monthlyPrice, detail: text.monthlyDetail },
        { value: 'YEARLY', title: text.yearlyTitle, price: text.yearlyPrice, detail: text.yearlyDetail },
    ] as const;
    const [step, setStep] = useState<1 | 2>(1);
    const [selectedRole, setSelectedRole] = useState<Role>(null);

    // Form fields
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [password, setPassword] = useState('');
    const [mobile, setMobile] = useState('');
    const [studentClass, setStudentClass] = useState('');
    const [childName, setChildName] = useState('');
    const [childMobile, setChildMobile] = useState('');
    const [subjectExpertise, setSubjectExpertise] = useState('');
    const [selectedPlan, setSelectedPlan] = useState<'BATCH' | 'FREE' | 'MONTHLY' | 'YEARLY'>('BATCH');
    const paidPlan = selectedPlan === 'MONTHLY' || selectedPlan === 'YEARLY';
    const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'BANK_TRANSFER'>('UPI');

    const [isLoading, setIsLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    // ADMIN CREATION STRATEGY COMMENT
    // Admin users will ONLY be created manually via the Supabase database interface
    // or a secure backend seed script. No public endpoint should create an Admin role.

    const handleRoleSelect = (role: Role) => {
        setSelectedRole(role);
        // The Fees page's website button asks for a website plan.
        if (new URLSearchParams(window.location.search).get('for') === 'website') setSelectedPlan('MONTHLY');
        setStep(2);
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        const payload = {
            role: selectedRole,
            firstName,
            lastName,
            password,
            mobileNumber: mobile,
            phone: mobile, // Task 1: Phone field
            class: studentClass, // Correct field name for API
            childName,
            childMobile,
            subjectExpertise
            , selectedPlan: paidPlan ? selectedPlan : 'FREE', // a batch has nothing to pay here
            paymentMethod: paidPlan ? paymentMethod : undefined,
        };

        try {
            const res = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setSuccess(true);
                setTimeout(() => {
                    router.push('/login');
                }, 2000);
            } else {
                const data = await res.json();
                alert(data.message || 'Registration failed');
            }
        } catch {
            alert('Registration failed. Please check your connection.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div data-theme="hum" className="hm">
            <section className="hm-auth">
                <div className="hm-container hm-auth__grid">
                    <div className="hm-auth__intro">
                        <h1>{step === 1 ? text.chooseTitle : text.profileTitle}</h1>
                        <p>
                            Already have an account?{' '}
                            <Link href="/login" className="hm-link">Sign in here</Link>
                        </p>
                    </div>

                    <div className="hm-auth__sheet">
                        {success ? (
                            <div className="hm-form hm-form--done" role="status">
                                <CheckCircle2 className="hm-done-icon" aria-hidden />
                                <h2 className="hm-form__head">{text.successTitle}</h2>
                                <p className="muted">{!paidPlan ? 'Redirecting to login...' : 'Your plan request is recorded. Payment is confirmed before full access is activated.'}</p>
                            </div>
                        ) : step === 1 ? (
                            <>
                                <ul className="hm-roles">
                                    {ROLES.map(({ role, Icon, title, detail }) => (
                                        <li key={role}>
                                            <button type="button" onClick={() => handleRoleSelect(role)} className="hm-role">
                                                <Icon aria-hidden />
                                                <span>
                                                    <b>{title}</b>
                                                    <span>{detail}</span>
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>

                                <p className="hm-or">Faster option</p>

                                <button
                                    type="button"
                                    onClick={() => {
                                        signIn('azure-ad');
                                    }}
                                    className="hm-btn hm-btn--block hm-btn--tall"
                                >
                                    <svg className="hm-ms" viewBox="0 0 23 23" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                        <path fill="#f3f3f3" d="M0 0h23v23H0z"/>
                                        <path fill="#f35325" d="M1 1h10v10H1z"/>
                                        <path fill="#81bc06" d="M12 1h10v10H12z"/>
                                        <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                                        <path fill="#ffba08" d="M12 12h10v10H12z"/>
                                    </svg>
                                    <span className="hm-btn__two">
                                        Sign up with Microsoft
                                        <small>{text.microsoftNote}</small>
                                    </span>
                                </button>
                            </>
                        ) : (
                            <form onSubmit={handleRegister} className="hm-form">
                                <div className="hm-form__wide">
                                    <button type="button" onClick={() => setStep(1)} className="hm-textbtn">
                                        <ChevronLeft aria-hidden className="inline h-4 w-4 align-[-2px]" /> Back
                                    </button>
                                </div>

                                {/* Global Fields */}
                                <div className="hm-field">
                                    <label htmlFor="reg-first">First Name</label>
                                    <div className="hm-field__wrap">
                                        <User aria-hidden />
                                        <input id="reg-first" type="text" autoComplete="given-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="hm-input" placeholder="John" />
                                    </div>
                                </div>
                                <div className="hm-field">
                                    <label htmlFor="reg-last">Last Name</label>
                                    <div className="hm-field__wrap">
                                        <User aria-hidden />
                                        <input id="reg-last" type="text" autoComplete="family-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} className="hm-input" placeholder="Doe" />
                                    </div>
                                </div>
                                <div className="hm-field">
                                    <label htmlFor="reg-mobile">Mobile Number</label>
                                    <div className="hm-field__wrap">
                                        <Phone aria-hidden />
                                        <input id="reg-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{10}" maxLength={10} required value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} className="hm-input" placeholder="10-digit mobile number" />
                                    </div>
                                </div>
                                <div className="hm-field">
                                    <label htmlFor="reg-password">Password</label>
                                    <div className="hm-field__wrap">
                                        <Lock aria-hidden />
                                        <input id="reg-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="hm-input" placeholder="At least 8 characters" />
                                    </div>
                                </div>

                                {/* Conditional Fields based on Role */}
                                {selectedRole === 'STUDENT' && (
                                    <>
                                        <div className="hm-field hm-form__wide">
                                            <label htmlFor="reg-class">Class/Grade</label>
                                            <select id="reg-class" required value={studentClass} onChange={(e) => setStudentClass(e.target.value)} className="hm-input">
                                                <option value="" disabled>Select a class</option>
                                                <option value="Class 11">Class 11</option>
                                                <option value="Class 12">Class 12</option>
                                            </select>
                                        </div>
                                        <fieldset className="hm-picks hm-form__wide">
                                            <legend className="hm-form__head">
                                                <b className="block text-lg">{text.accessTitle}</b>
                                                <p>{text.accessNote}</p>
                                            </legend>
                                            {PLANS.map(({ value, title, price, detail }) => (
                                                <label key={value} className="hm-pick">
                                                    <input type="radio" name="plan" value={value} checked={selectedPlan === value} onChange={() => setSelectedPlan(value)} />
                                                    <span><b>{title}</b><small>{detail}</small></span>
                                                    {price && <span className="hm-pick__price">{price}</span>}
                                                </label>
                                            ))}
                                        </fieldset>
                                        {paidPlan && (
                                            <div className="hm-field hm-form__wide">
                                                <p id="reg-pay" className="mb-2 font-bold">Preferred payment method</p>
                                                <div className="hm-toggles" role="group" aria-labelledby="reg-pay">
                                                    {([['UPI', 'UPI'], ['CARD', 'Card'], ['BANK_TRANSFER', 'Bank transfer']] as const).map(([value, label]) => (
                                                        <button type="button" key={value} onClick={() => setPaymentMethod(value)} aria-pressed={paymentMethod === value} className="hm-toggle">{label}</button>
                                                    ))}
                                                </div>
                                                <p className="hm-aside mt-3"><CheckCircle2 aria-hidden />{text.paymentNote}</p>
                                            </div>
                                        )}
                                    </>
                                )}

                                {selectedRole === 'PARENT' && (
                                    <>
                                        <div className="hm-field">
                                            <label htmlFor="reg-child">Child Name</label>
                                            <input id="reg-child" type="text" required value={childName} onChange={(e) => setChildName(e.target.value)} className="hm-input" placeholder="John Doe Jr." />
                                        </div>
                                        <div className="hm-field">
                                            <label htmlFor="reg-child-mobile">Child Mobile Number <span className="opt">(Optional)</span></label>
                                            <input id="reg-child-mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={childMobile} onChange={(e) => setChildMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} className="hm-input" placeholder="10-digit child mobile" />
                                        </div>
                                    </>
                                )}

                                {selectedRole === 'TEACHER' && (
                                    <div className="hm-field hm-form__wide">
                                        <label htmlFor="reg-subject">Subject Expertise</label>
                                        <input id="reg-subject" type="text" required value={subjectExpertise} onChange={(e) => setSubjectExpertise(e.target.value)} className="hm-input" placeholder="e.g. Advanced Calculus" />
                                    </div>
                                )}

                                <div className="hm-form__wide">
                                    <button type="submit" disabled={isLoading} className="hm-btn hm-btn--primary hm-btn--block">
                                        {isLoading ? <Loader2 className="hm-spin" aria-label="Creating your account" /> : (
                                            <>{selectedRole === 'STUDENT' && paidPlan ? 'Create account & continue to payment' : `Create ${selectedRole?.toLowerCase()} account`} <ArrowRight aria-hidden /></>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
}
