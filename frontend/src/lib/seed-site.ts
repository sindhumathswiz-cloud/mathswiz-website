import prisma from "@/lib/prisma";

export async function seedSiteData() {
    const count = await prisma.sitePage.count();
    if (count > 0) return;

    const defaultGlobalSettings = {
        instituteName: "Sindhu's Mathswiz Classes",
        mainColor: "#4f46e5",
        logoUrl: "/logo.png",
        navTabs: [
            { id: "1", label: "Exams", link: "/exams" },
            { id: "2", label: "Learn", link: "/learn" },
            { id: "3", label: "Practice", link: "/practice" },
            { id: "4", label: "Test", link: "/test" },
            { id: "5", label: "Achieve", link: "/achieve" }
        ]
    };

    const defaultHomeContent = {
        hero: {
            title: "Class 11 & 12 Mathematics, taught by Sindhu.",
            subtitle: "Class 11 and 12 Mathematics is the backbone of every competitive exam. Learn it properly in a small batch, with past papers, practice, tests and progress together in one app.",
            ctaText: "Join a batch",
            ctaLink: "/register",
            showBadge: true,
            badgeText: "Class 11 · Class 12 · Mathematics"
        },
        // Left empty: the homepage shows live counts (questions, textbooks) until real figures are entered.
        stats: [],
        features: [
            { title: "Doubt Buddy AI", description: "Get answers to any math problem instantly with our intelligent companion.", icon: "Sparkles" },
            { title: "Adaptive Practice", description: "Questions that adapt to your skill level for maximum growth.", icon: "Target" },
            { title: "Expert Support", description: "Direct access to Sindhu Mam's world-class teaching methodology.", icon: "Users" }
        ],
        // Only real students' words, added in the website editor; the homepage hides the section while empty.
        testimonials: [],
        faq: [
            { question: "How do I join a batch?", answer: "Go to your dashboard and enter the batch code provided by your teacher." },
            { question: "Is the Doubt Buddy available 24/7?", answer: "Yes! Our AI tutor is always online to help you with your math problems." }
        ],
        footer: {
            about: "Empowering students through AI-driven mathematics coaching.",
            contact: { address: "Greenwood Residency, Yapral, Secunderabad, Telangana 500087", phone: "+91 8919057248 / +91 9434289963", email: "sindhu.mathswiz@gmail.com" }
        }
    };

    await prisma.sitePage.create({
        data: { 
            slug: 'home', 
            title: 'Home', 
            content: defaultHomeContent, 
            globalSettings: defaultGlobalSettings,
            isPublished: true, 
            isVisible: true 
        }
    });

    await prisma.sitePage.createMany({
        data: [
            { slug: 'about-us', title: 'About Us', content: { hero: { title: 'About Mathswiz' } }, globalSettings: defaultGlobalSettings, isPublished: true, isVisible: true },
            { slug: 'courses', title: 'Courses', content: { hero: { title: 'Our Courses' } }, globalSettings: defaultGlobalSettings, isPublished: true, isVisible: true },
            { slug: 'contact', title: 'Contact', content: { hero: { title: 'Contact Us' } }, globalSettings: defaultGlobalSettings, isPublished: true, isVisible: true }
        ]
    });
}
