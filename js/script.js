'use strict';

// ============================================
// UTILITIES
// ============================================

const $  = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const debounce = (fn, ms = 10) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const lerpVal  = (a, b, t) => a + (b - a) * t;
const isMob    = () => window.innerWidth <= 768;

// ============================================
// STATE
// ============================================

const state = {
    theme:             localStorage.getItem('theme') || 'dark',
    contrast:          localStorage.getItem('contrast') || 'normal',
    language:          localStorage.getItem('language') || 'pt',
    mouseX: 0, mouseY: 0,
    followerX: 0, followerY: 0,
    followerFrozen:    false,
    frozenX: 0, frozenY: 0,
    currentFilter:     'all',
    skillsAnimated:    false,
    statsAnimated:     false,
    preloaderDone:     false,
    typingIndex:       0,
    charIndex:         0,
    isDeleting:        false,
    isTyping:          false,
    tripleClickCount:  0,
    tripleClickTimer:  null,
    easterClickTimes:  [],
    easterMsgIndex:    0,
};

const i18n = (pt, en) => state.language === 'en' ? en : pt;

// ============================================
// EASTER EGG MESSAGES
// ============================================

const easterMessages = [
    'Ei, calma. Bons sistemas não se apressam, e bons devs, também não.',
    'Quatro cliques detectados. Você está bem? Respira.',
    'Debugging em progresso... ou seria você o bug?',
    'Esse nível de pressa só vejo em loop infinito.',
    'Pressa em produção? Coragem. Depois não chama de “comportamento inesperado”.',
    'Compilar rápido não significa pensar rápido. Pausa estratégica ativada.',
    'Calma, dev. Até o deploy respira antes de quebrar.',
    'Se clicar mais rápido que lê, o bug vira feature por acidente.',
    'Ansiedade detectada no teclado. Recomendo um commit com mais juízo.',
    'Hotfix por impulso é só um bug com prazo curto.',
    'Seu ritmo está em 2x. Seu raciocínio pediu buffering.',
    'Nem o CI/CD gosta de pressa sem testes. Imagine eu.',
    'A pressa é inimiga da semântica, da lógica e da sua noite de sono.',
    'Respira. Código bom não nasce em modo pânico.',
    'Velocidade sem revisão é só retrabalho com autoestima.',
    'Tá sprintando sozinho? O backlog não vai fugir.',
];

// ============================================
// EASTER EGG — QUADRUPLE LEFT CLICK
// ============================================

const EasterEgg = {
    duration: 4500,
    requiredClicks: 4,
    maxWindow: 1100,
    maxGap: 450,

    init() {
        document.addEventListener('click', (e) => {
            if (typeof e.button === 'number' && e.button > 0) return;

            const now = Date.now();
            const previous = state.easterClickTimes[state.easterClickTimes.length - 1];

            if (previous && now - previous > this.maxGap) {
                state.easterClickTimes = [];
            }

            state.easterClickTimes.push(now);
            state.easterClickTimes = state.easterClickTimes.filter(t => now - t <= this.maxWindow);

            if (state.tripleClickTimer) clearTimeout(state.tripleClickTimer);
            state.tripleClickTimer = setTimeout(() => {
                state.easterClickTimes = [];
            }, this.maxGap);

            if (state.easterClickTimes.length >= this.requiredClicks) {
                state.easterClickTimes = [];
                clearTimeout(state.tripleClickTimer);
                this.trigger();
            }
        }, { capture: true });
    },

    trigger() {
        const msg = easterMessages[state.easterMsgIndex % easterMessages.length];
        state.easterMsgIndex++;

        Toast.show(`${msg}`, 'success', this.duration);
        this.flashColors();
    },

    flashColors() {
        $('.easter-color-flash')?.remove();

        const flash = document.createElement('div');
        flash.className = 'easter-color-flash';
        document.body.appendChild(flash);

        setTimeout(() => {
            flash.classList.add('hide');
            setTimeout(() => flash.remove(), 500);
        }, this.duration);
    }
};

// ============================================
// PRELOADER
// ============================================

const Preloader = {
    init() {
        const hide = () => this.hide();
        const safe = setTimeout(hide, 3000);

        if (document.readyState === 'complete') {
            clearTimeout(safe);
            setTimeout(hide, 400);
        } else {
            window.addEventListener('load', () => { clearTimeout(safe); setTimeout(hide, 500); });
        }
    },

    hide() {
        if (state.preloaderDone) return;
        state.preloaderDone = true;

        const el = $('#preloader');
        if (!el) { this.boot(); return; }

        el.classList.add('hidden');
        setTimeout(() => {
            el.style.display = 'none';
            document.body.classList.add('loaded');
            this.boot();
        }, 650);
    },

    boot() {
        AnimateOnScroll.init();
        Typing.start();
        Counters.init();
        if (!isMob()) {
            Magnetic.init();
        }
    }
};

// ============================================
// THEME
// ============================================

const Theme = {
    init() {
        document.documentElement.setAttribute('data-theme', state.theme);
        this.icon();
        const btn = $('#theme-toggle');
        if (btn) btn.addEventListener('click', () => this.toggle());
    },
    toggle() {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', state.theme);
        localStorage.setItem('theme', state.theme);
        this.icon();
    },
    icon() {
        const i = $('#theme-toggle i');
        if (i) i.className = state.theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
        const btn = $('#theme-toggle');
        if (btn) btn.dataset.tooltip = state.language === 'en' ? 'Theme' : 'Tema';
    }
};

const Contrast = {
    init() {
        this.apply();
        const btn = $('#contrast-toggle');
        if (btn) btn.addEventListener('click', () => this.toggle());
    },
    toggle() {
        state.contrast = state.contrast === 'high' ? 'normal' : 'high';
        localStorage.setItem('contrast', state.contrast);
        this.apply();
    },
    apply() {
        const active = state.contrast === 'high';
        document.documentElement.setAttribute('data-contrast', active ? 'high' : 'normal');
        const btn = $('#contrast-toggle');
        if (!btn) return;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
        const label = state.language === 'en'
            ? (active ? 'Disable high contrast' : 'Enable high contrast')
            : (active ? 'Desativar alto contraste' : 'Ativar alto contraste');
        btn.setAttribute('aria-label', label);
        btn.dataset.tooltip = state.language === 'en' ? 'High contrast' : 'Alto contraste';
    }
};

const Language = {
    originals: null,
    typing: {
        pt: [
            'Engenheiro de Computação',
            'Especialista em Sistemas Embarcados',
            'Desenvolvedor IoT & Automação',
            'Desenvolvedor de Software',
            'Instrutor de Robótica',
            'Pesquisador & Ensusiasta',
            'Criador de soluções IoT conectadas',
            'Integração hardware e frontend',
            'Desenvolvedor Front-end & Web',
            'Mentor em robótica e programação',
            'Prototipador de produtos embarcados',
            'Automação IoT e sistemas inteligentes',
            'Desenvolvimento de firmware e APIs',
            'Arquitetura de soluções escaláveis',
            'Engenharia aplicada à inovação',
            'Projetos de eletrônica e software',
            'Internet das Coisas',
            'Soluções embarcadas para indústria 4.0',
            'Integração de sensores, nuvem e dashboards',
            'Desenvolvedor de interfaces modernas e responsivas',
            'Especialista em prototipagem rápida e validação',
            'Programação aplicada à automação inteligente',
            'Transformando ideias em produtos conectados',
        ],
        en: [
            'Computer Engineering Student',
            'Embedded Systems Specialist',
            'IoT & Automation Developer',
            'Software Developer',
            'Robotics Instructor',
            'Researcher & Technology Enthusiast',
            'Creator of connected IoT solutions',
            'Hardware and frontend integration',
            'Front-end & Web Developer',
            'Robotics and programming mentor',
            'Embedded product prototyper',
            'IoT automation and intelligent systems',
            'Firmware and API development',
            'Scalable solution architecture',
            'Engineering applied to innovation',
            'Electronics and software projects',
            'Internet of Things',
            'Embedded solutions for Industry 4.0',
            'Sensors, cloud and dashboard integration',
            'Modern responsive interface developer',
            'Rapid prototyping and validation specialist',
            'Programming for intelligent automation',
            'Turning ideas into connected products',
        ],
    },
    en: [
        ['.skip-link', 'textContent', 'Skip to content'],
        ['.floating-controls', 'aria-label', 'Display preferences'],
        ['#theme-toggle', 'aria-label', 'Toggle theme'],
        ['#contrast-toggle', 'aria-label', 'Enable high contrast'],
        ['#language-toggle', 'aria-label', 'Mudar idioma para português'],
        ['.nav-link[href="#home"]', 'textContent', 'Home'],
        ['.nav-link[href="#about"]', 'textContent', 'About'],
        ['.nav-link[href="#experience"]', 'textContent', 'Experience'],
        ['.nav-link[href="#projects"]', 'textContent', 'Projects'],
        ['.nav-link[href="#skills"]', 'textContent', 'Skills'],
        ['.nav-link[href="#github"]', 'textContent', 'GitHub'],
        ['.nav-link[href="#credentials"]', 'textContent', 'Certificates'],
        ['.nav-link[href="#publications"]', 'textContent', 'Publications'],
        ['.nav-link[href="#contact"]', 'textContent', 'Contact'],
        ['.badge-text', 'textContent', 'Welcome to my portfolio'],
        ['.hero-title', 'innerHTML', 'Hi, I am <span class="gradient-text">José Ribamar</span>'],
        ['.hero-description', 'innerHTML', 'Computer Engineering and Systems professional focused on <strong>Embedded Systems</strong>, <strong>IoT</strong>, <strong>FPGA</strong>, <strong>Microelectronics</strong>, <strong>Robotics</strong> and <strong>Software Development</strong>. Turning hardware and software into real solutions.'],
        ['.hero-cta .btn-primary', 'innerHTML', '<i class="fas fa-code"></i> View Projects'],
        ['.hero-cta .btn-secondary', 'innerHTML', '<i class="fas fa-envelope"></i> Contact Me'],
        ['#about .section-tag', 'innerHTML', '<i class="fas fa-user"></i> Learn more'],
        ['#about .section-title', 'textContent', 'About Me'],
        ['#about .section-description', 'textContent', 'Engineer passionate about turning ideas into real technology solutions'],
        ['#experience .section-tag', 'innerHTML', '<i class="fas fa-briefcase"></i> Background'],
        ['#experience .section-title', 'textContent', 'Professional Experience'],
        ['#projects .section-title', 'textContent', 'Featured Projects'],
        ['#projects .section-description', 'textContent', 'Real solutions integrating hardware, software and applied engineering'],
        ['#skills .section-title', 'textContent', 'Technical Skills'],
        ['#skills .section-description', 'textContent', 'Hardware, software and tools I work with'],
        ['#github .section-title', 'textContent', 'GitHub Activity'],
        ['#github .section-description', 'textContent', 'My contributions and development statistics'],
        ['.github-panel-header h3', 'textContent', 'Top Languages'],
        ['.github-panel-header span', 'textContent', 'Public repositories'],
        ['.github-cta .btn', 'innerHTML', '<i class="fab fa-github"></i> Visit GitHub'],
        ['.education .section-tag', 'innerHTML', '<i class="fas fa-graduation-cap"></i> Education'],
        ['.education .section-title', 'textContent', 'Education & Programs'],
        ['#credentials .section-tag', 'innerHTML', '<i class="fas fa-certificate"></i> Credentials'],
        ['#credentials .section-title', 'textContent', 'Certificates & Records'],
        ['#credentials .section-description', 'textContent', 'Programs, training and records that support my technical work'],
        ['#publications .section-tag', 'innerHTML', '<i class="fas fa-book-open"></i> Research'],
        ['#publications .section-title', 'textContent', 'Publications & Patents'],
        ['#publications .section-description', 'textContent', 'Academic work, records and technical outputs connected to my engineering practice'],
        ['#contact .section-tag', 'innerHTML', '<i class="fas fa-envelope"></i> Get in touch'],
        ['#contact .section-title', 'textContent', "Let's Work Together?"],
        ['#contact .section-description', 'textContent', "I'm open to opportunities, collaborations and challenging projects. If you want my resume, just ask here."],
        ['.form-header h3', 'textContent', 'Send a Message'],
        ['.form-header p', 'textContent', 'I will reply as soon as possible. On deploy, the message is sent directly to my e-mail.'],
        ['label[for="name"]', 'innerHTML', '<i class="fas fa-user"></i> Name'],
        ['#name', 'placeholder', 'Your full name'],
        ['label[for="email"]', 'innerHTML', '<i class="fas fa-envelope"></i> E-mail'],
        ['#email', 'placeholder', 'you@email.com'],
        ['label[for="subject"]', 'innerHTML', '<i class="fas fa-tag"></i> Subject'],
        ['#subject', 'placeholder', 'Ex: Project opportunity, resume request...'],
        ['label[for="message"]', 'innerHTML', '<i class="fas fa-comment"></i> Message'],
        ['#message', 'placeholder', 'Write your message here...'],
        ['#contact-form button[type="submit"]', 'innerHTML', '<i class="fas fa-paper-plane"></i> Send Message'],
        ['.copy-email-btn', 'innerHTML', '<i class="fas fa-copy"></i> Copy e-mail'],
        ['.cv-request-content h4', 'textContent', 'Want my Resume?'],
        ['.cv-request-content p', 'textContent', 'Contact me through the form, by e-mail or LinkedIn. I will be happy to share it.'],
        ['.cv-mailto', 'innerHTML', '<i class="fas fa-paper-plane"></i> Request by e-mail'],
        ['.contact-social h4', 'textContent', 'Social Networks'],
        ['.footer-brand p', 'textContent', 'Turning ideas into real solutions through engineering'],
        ['.footer-column:nth-child(1) h4', 'textContent', 'Navigation'],
        ['.footer-column:nth-child(2) h4', 'textContent', 'Areas'],
        ['.footer-column:nth-child(3) h4', 'textContent', 'Contact'],
        ['.footer-bottom p', 'textContent', '© 2024 José Ribamar Cerqueira Muniz. All rights reserved.'],
        ['#scroll-to-top', 'aria-label', 'Back to top'],
        ['.loading-text', 'innerHTML', 'Loading<span class="dots"></span>'],
        ['.hero-stats .stat-item:nth-child(1) .stat-label', 'textContent', 'Residency Hours'],
        ['.hero-stats .stat-item:nth-child(3) .stat-label', 'textContent', 'Completed Projects'],
        ['.hero-stats .stat-item:nth-child(5) .stat-label', 'textContent', 'Publications'],
        ['.floating-card.card-1 span', 'textContent', 'Embedded Systems'],
        ['.floating-card.card-2 span', 'textContent', 'FPGA & HDL'],
        ['.floating-card.card-3 span', 'textContent', 'IoT & Automation'],
        ['.floating-card.card-4 span', 'textContent', 'Software Dev'],
        ['#about .text-block:nth-child(1) h3', 'textContent', 'Education'],
        ['#about .text-block:nth-child(1) p', 'innerHTML', 'Undergraduate student in <strong>Computer Engineering and Systems</strong>, with technical training in Information Technology. My path is built around the integration of hardware, software and applied engineering.'],
        ['#about .text-block:nth-child(2) h3', 'textContent', 'Specialization'],
        ['#about .text-block:nth-child(2) p', 'innerHTML', 'I am currently studying <strong>Microelectronics for Digital Front-End</strong> through the <strong>CI Digital Program (UEMA/SOFTEX/MCTI)</strong>, one of Brazil\'s most selective MCTI programs.'],
        ['#about .text-block:nth-child(3) h3', 'textContent', 'Applied Experience'],
        ['#about .text-block:nth-child(3) p', 'innerHTML', 'I completed <strong>EmbarcaTech</strong>, a 480-hour technological residency in Embedded Systems and FPGA, with an applied project developed with <strong>Equatorial Energia</strong> in the real electrical infrastructure of Maranhão.'],
        ['.achievement-item:nth-child(1) h4', 'textContent', 'Competitions'],
        ['.achievement-item:nth-child(1) p', 'textContent', 'State, national and international events'],
        ['.achievement-item:nth-child(2) h4', 'textContent', 'Publications'],
        ['.achievement-item:nth-child(2) p', 'textContent', 'Academic chapters and patent work'],
        ['.achievement-item:nth-child(3) h4', 'textContent', 'Teaching'],
        ['.achievement-item:nth-child(3) p', 'textContent', 'Educational Robotics Instructor'],
        ['.profile-role', 'textContent', 'Computer Engineering and Systems'],
        ['.profile-location', 'innerHTML', '<i class="fas fa-map-marker-alt"></i> São Luís, Maranhão — Brazil'],
        ['.profile-stats .stat:nth-child(1) .stat-text', 'textContent', 'Hours'],
        ['.profile-stats .stat:nth-child(2) .stat-text', 'textContent', 'MCTI Programs'],
        ['.profile-stats .stat:nth-child(3) .stat-text', 'textContent', 'Levels'],
        ['.profile-cv-note p', 'textContent', 'Interested in my resume?'],
        ['.cv-contact-link', 'textContent', 'Contact me and request it →'],
        ['.profile-actions .btn', 'innerHTML', '<i class="fas fa-envelope"></i> Contact Me'],
        ['.timeline-item:nth-child(1) .timeline-date', 'textContent', 'Current'],
        ['.timeline-item:nth-child(1) h3', 'textContent', 'Robotics & Embedded Systems Instructor'],
        ['.timeline-item:nth-child(1) .timeline-company', 'textContent', 'Technology Education'],
        ['.timeline-item:nth-child(1) .timeline-description', 'textContent', 'Training teams for technology competitions at state, national and international levels. Achievements include national podiums and qualification for a world tournament.'],
        ['.timeline-item:nth-child(1) .tag:nth-child(1)', 'textContent', 'Robotics'],
        ['.timeline-item:nth-child(1) .tag:nth-child(4)', 'textContent', 'Teaching'],
        ['.timeline-item:nth-child(1) .tag:nth-child(5)', 'textContent', 'Competitions'],
        ['.timeline-item:nth-child(2) h3', 'textContent', 'Serial Multiplexer Project'],
        ['.timeline-item:nth-child(2) .timeline-description', 'textContent', 'Applied development of a solution for simultaneous communication in power-grid reclosers in Maranhão, integrating embedded systems, GPRS, DNP3 and remote configuration.'],
        ['.timeline-item:nth-child(2) .tag:nth-child(1)', 'textContent', 'Embedded Systems'],
        ['.timeline-item:nth-child(3) h3', 'textContent', 'Front-End Developer'],
        ['.timeline-item:nth-child(3) .timeline-description', 'textContent', 'Development of systems and digital interfaces for the state public sector. Focus on React.js, reusable components and user experience.'],
        ['.timeline-item:nth-child(4) .timeline-date', 'textContent', 'Internship'],
        ['.timeline-item:nth-child(4) h3', 'textContent', 'Technical Support'],
        ['.timeline-item:nth-child(4) .timeline-description', 'textContent', 'IT infrastructure, equipment maintenance and support for institutional users.'],
        ['.timeline-item:nth-child(4) .tag:nth-child(1)', 'textContent', 'Infrastructure'],
        ['.timeline-item:nth-child(4) .tag:nth-child(2)', 'textContent', 'Support'],
        ['#projects .section-tag', 'innerHTML', '<i class="fas fa-code"></i> Portfolio'],
        ['.filter-btn[data-filter="all"]', 'innerHTML', '<i class="fas fa-th"></i> All'],
        ['.filter-btn[data-filter="robotics"]', 'innerHTML', '<i class="fas fa-robot"></i> Robotics'],
        ['.project-details-trigger', 'title', 'View details'],
        ['.project-details-trigger', 'aria-label', 'View project details'],
        ['.project-repo-link', 'title', 'Repository coming soon'],
        ['.project-repo-link', 'aria-label', 'Repository coming soon'],
        ['.project-badge', 'innerHTML', '<i class="fas fa-star"></i> Featured'],
        ['.project-badge.success', 'innerHTML', '<i class="fas fa-trophy"></i> Awarded'],
        ['.project-card:nth-child(1) .project-title', 'textContent', 'Serial Multiplexer for Reclosers'],
        ['.project-card:nth-child(1) .project-description', 'textContent', 'Embedded solution applied to Maranhão power-grid reclosers, enabling remote configuration through GPRS, DNP3 and serial multiplexing without interrupting supervision.'],
        ['.project-card:nth-child(1) .tech-badge:nth-child(2)', 'textContent', 'Microcontrollers'],
        ['.project-card:nth-child(1) .project-stats span', 'innerHTML', '<i class="fas fa-industry"></i> Industrial'],
        ['.project-card:nth-child(2) .project-description', 'textContent', 'Guided VHDL and Verilog projects that turn digital specifications into verifiable modules, focused on synthesis, simulation and FPGA validation.'],
        ['.project-card:nth-child(3) .project-title', 'textContent', 'Educational Robotics'],
        ['.project-card:nth-child(3) .project-subtitle', 'textContent', 'National and International Competitions'],
        ['.project-card:nth-child(3) .project-description', 'textContent', 'Training students in logic, programming and applied robotics, using Arduino, sensors and embedded systems in award-winning national competition teams.'],
        ['.project-card:nth-child(3) .tech-badge:nth-child(3)', 'textContent', 'Sensors'],
        ['.project-card:nth-child(4) .project-subtitle', 'textContent', 'Monitoring Systems'],
        ['.project-card:nth-child(4) .project-description', 'textContent', 'IoT solutions for sensor data collection, communication and visualization, connecting embedded devices, wireless protocols and monitoring dashboards.'],
        ['.project-card:nth-child(5) .project-subtitle', 'textContent', 'Web Development'],
        ['.project-card:nth-child(5) .project-description', 'textContent', 'Responsive professional portfolio interface focused on performance, accessibility, GitHub integration and consistent mobile and desktop experience.'],
        ['.project-card:nth-child(6) .project-title', 'textContent', 'Data Science & AI'],
        ['.project-card:nth-child(6) .project-subtitle', 'textContent', 'Analytics and Machine Learning'],
        ['.project-card:nth-child(6) .project-description', 'textContent', 'Technical foundation in Python, data analysis and visualization to turn data into indicators, dashboards and decision support for technical projects.'],
        ['.project-footer .project-repo-link', 'innerHTML', '<i class="fab fa-github"></i> Code'],
        ['.project-footer .project-details-trigger', 'innerHTML', '<i class="fas fa-external-link-alt"></i> Details'],
        ['.projects-cta .btn', 'innerHTML', '<i class="fab fa-github"></i> View All Projects on GitHub'],
        ['#skills .section-tag', 'innerHTML', '<i class="fas fa-tools"></i> Technologies'],
        ['.bento-item:nth-child(2) h3', 'textContent', 'Hardware & Embedded Systems'],
        ['.bento-item:nth-child(2) .skill-badge:nth-child(3) span', 'textContent', 'Microcontrollers'],
        ['.bento-item:nth-child(2) .skill-badge:nth-child(6) span', 'textContent', 'Electronics'],
        ['.bento-item:nth-child(3) h3', 'textContent', 'FPGA & Microelectronics'],
        ['.bento-item:nth-child(3) .skill-badge:nth-child(4) span', 'textContent', 'Digital Logic'],
        ['.bento-item:nth-child(4) h3', 'textContent', 'IoT & Automation'],
        ['.bento-item:nth-child(4) .skill-badge:nth-child(1) span', 'textContent', 'Sensor Networks'],
        ['.bento-item:nth-child(4) .skill-badge:nth-child(4) span', 'textContent', 'Industrial Automation'],
        ['.bento-item:nth-child(6) h3', 'textContent', 'Data & AI'],
        ['.bento-item:nth-child(6) .skill-badge:nth-child(4) span', 'textContent', 'Computer Vision'],
        ['.github-card:nth-child(1) .card-label', 'textContent', 'Repositories'],
        ['.github-card:nth-child(4) .card-label', 'textContent', 'Followers'],
        ['#github-languages .github-loading', 'textContent', 'Calculating languages...'],
        ['.education-card:nth-child(1) .education-badge', 'textContent', 'In progress'],
        ['.education-card:nth-child(1) h3', 'textContent', 'Computer Engineering and Systems'],
        ['.education-card:nth-child(1) .education-institution', 'textContent', 'Undergraduate degree'],
        ['.education-card:nth-child(1) .education-skills span:nth-child(3)', 'textContent', 'Networks'],
        ['.education-card:nth-child(2) .education-badge', 'textContent', 'In progress'],
        ['.education-card:nth-child(2) h3', 'textContent', 'Microelectronics for Digital Front-End'],
        ['.education-card:nth-child(3) .education-badge', 'textContent', 'Completed'],
        ['.education-card:nth-child(3) h3', 'textContent', 'Embedded Systems and FPGA Residency'],
        ['.education-card:nth-child(3) .education-skills span:nth-child(1)', 'textContent', 'Embedded'],
        ['.education-card:nth-child(4) .education-badge', 'textContent', 'Completed'],
        ['.education-card:nth-child(4) h3', 'textContent', 'Information Technology Technician'],
        ['.education-card:nth-child(4) .education-institution', 'textContent', 'Technical High School'],
        ['.education-card:nth-child(4) .education-skills span:nth-child(1)', 'textContent', 'Networks'],
        ['.education-card:nth-child(4) .education-skills span:nth-child(2)', 'textContent', 'Programming'],
        ['.education-card:nth-child(4) .education-skills span:nth-child(3)', 'textContent', 'Support'],
        ['.credential-card:nth-child(1) .credential-status', 'textContent', 'Completed'],
        ['.credential-card:nth-child(1) h3', 'textContent', 'EmbarcaTech Residency'],
        ['.credential-card:nth-child(1) p', 'textContent', '480 hours in Embedded Systems and FPGA, with an applied project developed with Equatorial Energia.'],
        ['.credential-card:nth-child(2) .credential-status', 'textContent', 'In progress'],
        ['.credential-card:nth-child(2) h3', 'textContent', 'Digital Microelectronics'],
        ['.credential-card:nth-child(2) p', 'textContent', 'Specialization focused on digital front-end, HDL, digital logic and integrated-circuit development flow.'],
        ['.credential-card:nth-child(3) .credential-status', 'textContent', 'Academic record'],
        ['.credential-card:nth-child(3) h3', 'textContent', 'Lattes CV'],
        ['.credential-card:nth-child(3) p', 'textContent', 'Public record of academic background, education and technical activities.'],
        ['.credential-link', 'textContent', 'View Lattes'],
        ['.publication-card:nth-child(1) .publication-status', 'textContent', 'Technical paper'],
        ['.publication-card:nth-child(1) h3', 'textContent', 'Serial Multiplexer for Simultaneous Communications'],
        ['.publication-card:nth-child(1) .publication-date', 'textContent', 'EmbarcaTech · IFMA / SOFTEX / MCTI'],
        ['.publication-card:nth-child(1) p:not(.publication-date)', 'textContent', 'Paper developed during the EmbarcaTech residency, presenting an embedded solution to reduce field-team displacement and enable remote switching between serial channels in power-grid reclosers.'],
        ['.publication-card:nth-child(1) .publication-meta span:nth-child(1)', 'innerHTML', '<i class="fas fa-microchip"></i> Embedded Systems'],
        ['.publication-card:nth-child(1) .publication-meta span:nth-child(2)', 'innerHTML', '<i class="fas fa-bolt"></i> Electrical automation'],
        ['.publication-card:nth-child(2) .publication-status', 'textContent', 'Published chapter'],
        ['.publication-card:nth-child(2) h3', 'textContent', 'Development of a Tool to Support Babassu Coconut Peeling and Breaking'],
        ['.publication-card:nth-child(2) .publication-date', 'textContent', 'AYA Editora · Oct 31, 2024'],
        ['.publication-card:nth-child(2) p:not(.publication-date)', 'textContent', 'Modeling, simulation and construction project that resulted in three tool models to support babassu coconut processing, seeking more safety, ergonomics and productivity in manual work.'],
        ['.publication-card:nth-child(2) .publication-meta span:nth-child(1)', 'innerHTML', '<i class="fas fa-screwdriver-wrench"></i> Mechanical design'],
        ['.publication-card:nth-child(2) .publication-meta span:nth-child(2)', 'innerHTML', '<i class="fas fa-user-shield"></i> Ergonomics'],
        ['.publication-card:nth-child(2) .publication-link', 'textContent', 'View DOI / publication'],
        ['.publication-card:nth-child(3) .publication-status', 'textContent', 'Published chapter'],
        ['.publication-card:nth-child(3) h3', 'textContent', 'Front-End and Back-End Development for Wireless Sensor Nodes'],
        ['.publication-card:nth-child(3) .publication-date', 'textContent', 'Atena Editora · Dec 8, 2023'],
        ['.publication-card:nth-child(3) p:not(.publication-date)', 'textContent', 'Offline ESP32 solution to collect, store and visualize environmental sensor data through charts and CSV export, using solar power and local access from computers or mobile devices.'],
        ['.publication-card:nth-child(3) .publication-meta span:nth-child(1)', 'innerHTML', '<i class="fas fa-wifi"></i> Sensor networks'],
        ['.publication-card:nth-child(3) .publication-meta span:nth-child(2)', 'innerHTML', '<i class="fas fa-chart-line"></i> Dashboard'],
        ['.publication-card:nth-child(3) .publication-link', 'textContent', 'View chapter'],
        ['.publication-card:nth-child(4) .publication-status', 'textContent', 'Published chapter'],
        ['.publication-card:nth-child(4) h3', 'textContent', 'Evaluation of Security Tools for Wireless Sensor Networks'],
        ['.publication-card:nth-child(4) .publication-date', 'textContent', 'AYA Editora'],
        ['.publication-card:nth-child(4) p:not(.publication-date)', 'textContent', 'Applied evaluation of AES encryption, CCM protocol and steganography to protect data in wireless sensor networks, balancing confidentiality and efficiency in embedded devices.'],
        ['.publication-card:nth-child(4) .publication-meta span:nth-child(1)', 'innerHTML', '<i class="fas fa-lock"></i> Security'],
        ['.publication-card:nth-child(4) .publication-meta span:nth-child(2)', 'innerHTML', '<i class="fas fa-network-wired"></i> WSN'],
        ['.publication-card:nth-child(4) .publication-link', 'textContent', 'View DOI / publication'],
        ['.publication-card:nth-child(5) .publication-status', 'textContent', 'Linked patent'],
        ['.publication-card:nth-child(5) h3', 'textContent', 'Tool for Babassu Coconut Peeling and Breaking'],
        ['.publication-card:nth-child(5) p', 'textContent', 'Intellectual-property record linked to the babassu coconut tool, reinforcing the applied potential of the project in safety, ergonomics and productivity for fruit handling.'],
        ['.publication-card:nth-child(5) .publication-meta span:nth-child(1)', 'innerHTML', '<i class="fas fa-shield-halved"></i> Intellectual property'],
        ['.publication-card:nth-child(5) .publication-meta span:nth-child(2)', 'innerHTML', '<i class="fas fa-screwdriver-wrench"></i> Applied tool'],
        ['.info-card:nth-of-type(2) h4', 'textContent', 'Location'],
        ['.info-card:nth-of-type(2) p', 'textContent', 'São Luís, Maranhão — Brazil'],
        ['.social-btn:nth-child(3) span', 'textContent', 'E-mail'],
        ['.footer-column:nth-child(1) li:nth-child(1) a', 'textContent', 'Home'],
        ['.footer-column:nth-child(1) li:nth-child(2) a', 'textContent', 'About'],
        ['.footer-column:nth-child(1) li:nth-child(3) a', 'textContent', 'Projects'],
        ['.footer-column:nth-child(1) li:nth-child(4) a', 'textContent', 'Publications'],
        ['.footer-column:nth-child(1) li:nth-child(5) a', 'textContent', 'Contact'],
        ['.footer-column:nth-child(2) li:nth-child(1) a', 'textContent', 'Embedded Systems'],
        ['.footer-column:nth-child(2) li:nth-child(2) a', 'textContent', 'FPGA & Microelectronics'],
        ['.footer-column:nth-child(2) li:nth-child(3) a', 'textContent', 'IoT & Automation'],
        ['.project-modal-close', 'aria-label', 'Close details'],
        ['.project-modal-note', 'innerHTML', '<i class="fas fa-link"></i> Real repository and demo links can be added when you send them.'],
    ],
    init() {
        this.captureOriginals();
        this.apply(state.language);
        const btn = $('#language-toggle');
        if (btn) btn.addEventListener('click', () => this.toggle());
    },
    captureOriginals() {
        this.originals = this.en.map(([selector, prop]) => {
            const values = [...$$(selector)].map(el => this.get(el, prop));
            return [selector, prop, values];
        });
    },
    get(el, prop) {
        if (prop === 'textContent') return el.textContent;
        if (prop === 'innerHTML') return el.innerHTML;
        return el.getAttribute(prop) || '';
    },
    set(selector, prop, value) {
        const values = Array.isArray(value) ? value : null;
        $$(selector).forEach((el, index) => {
            const next = values ? (values[index] ?? values[0] ?? '') : value;
            if (prop === 'textContent') el.textContent = next;
            else if (prop === 'innerHTML') el.innerHTML = next;
            else el.setAttribute(prop, next);
        });
    },
    toggle() {
        this.apply(state.language === 'pt' ? 'en' : 'pt');
    },
    apply(lang) {
        state.language = lang;
        localStorage.setItem('language', lang);
        document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';

        const entries = lang === 'en' ? this.en : this.originals || [];
        entries.forEach(([selector, prop, value]) => this.set(selector, prop, value));

        const btn = $('#language-toggle');
        if (btn) {
            btn.textContent = lang === 'en' ? 'PT' : 'EN';
            btn.setAttribute('aria-pressed', String(lang === 'en'));
            btn.setAttribute('aria-label', lang === 'en' ? 'Mudar idioma para português' : 'Switch language to English');
            btn.dataset.tooltip = lang === 'en' ? 'Português' : 'English';
        }

        Theme.icon();
        Contrast.apply();
        Typing.setLanguage(lang);
    }
};

// ============================================
// CUSTOM CURSOR
// ============================================

const Cursor = {
    init() {
        if (isMob()) return;
        const cur = $('#custom-cursor');
        const fol = $('#cursor-follower');
        if (!cur || !fol) return;

        // Track mouse
        document.addEventListener('mousemove', (e) => {
            state.mouseX = e.clientX;
            state.mouseY = e.clientY;
            cur.style.left = `${e.clientX}px`;
            cur.style.top  = `${e.clientY}px`;
        });

        // Click anywhere: freeze/unfreeze follower
        document.addEventListener('click', (e) => {
            const isActionable = e.target.closest('a, button, .filter-btn, .overlay-btn, .project-link, .magnetic');

            if (!isActionable) {
                if (!state.followerFrozen) {
                    // Freeze at click position
                    state.followerFrozen = true;
                    state.frozenX = e.clientX;
                    state.frozenY = e.clientY;
                    fol.style.left       = `${e.clientX - 20}px`;
                    fol.style.top        = `${e.clientY - 20}px`;
                    fol.style.transition = 'left .3s ease, top .3s ease, border-color .3s, box-shadow .3s, transform .3s';
                    fol.classList.add('frozen');
                    setTimeout(() => { fol.style.transition = ''; }, 350);
                } else {
                    // Check if clicked near frozen follower to unfreeze
                    const dx = e.clientX - state.frozenX;
                    const dy = e.clientY - state.frozenY;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist <= 30) {
                        state.followerFrozen = false;
                        fol.classList.remove('frozen');
                    }
                }
            }
        });

        this.animate();
        this.hover();
    },

    animate() {
        const fol = $('#cursor-follower');
        if (!fol) return;

        if (!state.followerFrozen) {
            state.followerX = lerpVal(state.followerX, state.mouseX, 0.12);
            state.followerY = lerpVal(state.followerY, state.mouseY, 0.12);
            fol.style.left = `${state.followerX - 20}px`;
            fol.style.top  = `${state.followerY - 20}px`;
        }

        requestAnimationFrame(() => this.animate());
    },

    hover() {
        const cur = $('#custom-cursor');
        const fol = $('#cursor-follower');
        if (!cur || !fol) return;

        $$('a, button, .filter-btn, .project-link, input, textarea').forEach(el => {
            el.addEventListener('mouseenter', () => {
                cur.style.transform = 'translate(-50%,-50%) scale(2)';
                cur.style.opacity   = '0.3';
                if (!state.followerFrozen) {
                    fol.style.transform = 'scale(0.4)';
                    fol.style.opacity   = '0';
                }
            });
            el.addEventListener('mouseleave', () => {
                cur.style.transform = 'translate(-50%,-50%) scale(1)';
                cur.style.opacity   = '1';
                if (!state.followerFrozen) {
                    fol.style.transform = 'scale(1)';
                    fol.style.opacity   = '1';
                }
            });
        });
    }
};

// ============================================
// MAGNETIC BUTTONS
// ============================================

const Magnetic = {
    init() {
        if (isMob()) return;
        $$('.magnetic').forEach(el => this.bind(el));
    },
    bind(el) {
        el.addEventListener('mousemove', (e) => {
            const r  = el.getBoundingClientRect();
            const x  = (e.clientX - r.left - r.width  / 2) * 0.3;
            const y  = (e.clientY - r.top  - r.height / 2) * 0.3;
            el.style.transform = `translate(${x}px,${y}px)`;
        });
        el.addEventListener('mouseleave', () => {
            el.style.transition = 'transform .5s cubic-bezier(.34,1.56,.64,1)';
            el.style.transform  = '';
            setTimeout(() => { el.style.transition = ''; }, 500);
        });
    }
};

// ============================================
// NAVBAR
// ============================================

const Navbar = {
    init() {
        this.scroll();
        this.toggle();
        this.links();
        window.addEventListener('scroll', debounce(() => this.scroll(), 10));
    },
    scroll() {
        const nb = $('#navbar');
        if (nb) nb.classList.toggle('scrolled', window.scrollY > 50);
        this.active();
    },
    toggle() {
        const btn  = $('#nav-toggle');
        const menu = $('#nav-menu');
        if (!btn || !menu) return;
        btn.addEventListener('click', () => {
            const open = menu.classList.toggle('active');
            btn.classList.toggle('active', open);
            btn.setAttribute('aria-expanded', String(open));
            btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
            document.body.style.overflow = open ? 'hidden' : '';
        });
        document.addEventListener('click', (e) => {
            const nb = $('#navbar');
            if (nb && !nb.contains(e.target)) {
                menu.classList.remove('active');
                btn.classList.remove('active');
                btn.setAttribute('aria-expanded', 'false');
                btn.setAttribute('aria-label', 'Abrir menu');
                document.body.style.overflow = '';
            }
        });
    },
    links() {
        $$('.nav-link').forEach(l => {
            l.addEventListener('click', () => {
                $('#nav-menu').classList.remove('active');
                $('#nav-toggle').classList.remove('active');
                $('#nav-toggle').setAttribute('aria-expanded', 'false');
                $('#nav-toggle').setAttribute('aria-label', 'Abrir menu');
                document.body.style.overflow = '';
            });
        });
        $$('a[href^="#"]').forEach(a => {
            a.addEventListener('click', (e) => {
                e.preventDefault();
                const t = $(a.getAttribute('href'));
                if (t) window.scrollTo({ top: t.offsetTop - 80, behavior: 'smooth' });
            });
        });
    },
    active() {
        const sy = window.pageYOffset;
        $$('section[id]').forEach(sec => {
            const top = sec.offsetTop - 120;
            const id  = sec.getAttribute('id');
            const lnk = $(`.nav-link[href="#${id}"]`);
            if (lnk) lnk.classList.toggle('active', sy >= top && sy < top + sec.offsetHeight);
        });
    }
};

// ============================================
// SCROLL TO TOP
// ============================================

const ScrollTop = {
    init() {
        window.addEventListener('scroll', debounce(() => {
            const btn = $('#scroll-to-top');
            if (btn) btn.classList.toggle('show', window.scrollY > 500);
        }, 100));
        const btn = $('#scroll-to-top');
        if (btn) btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    }
};

// ============================================
// TYPING EFFECT
// ============================================

const Typing = {
    texts: Language.typing[state.language] || Language.typing.pt,
    originalTexts: [
        'Engenheiro de Computação',
        'Especialista em Sistemas Embarcados',
        'Desenvolvedor IoT & Automação',
        'Desenvolvedor de Software',
        'Instrutor de Robótica',
        'Pesquisador & Ensusiasta',
        'Criador de soluções IoT conectadas',
        'Integração hardware e frontend',
        'Desenvolvedor Front-end & Web',
        'Mentor em robótica e programação',
        'Prototipador de produtos embarcados',
        'Automação IoT e sistemas inteligentes',
        'Desenvolvimento de firmware e APIs',
        'Arquitetura de soluções escaláveis',
        'Engenharia aplicada à inovação',
        'Projetos de eletrônica e software',
        'Internet das Coisas',
        'Soluções embarcadas para indústria 4.0',
        'Integração de sensores, nuvem e dashboards',
        'Desenvolvedor de interfaces modernas e responsivas',
        'Especialista em prototipagem rápida e validação',
        'Programação aplicada à automação inteligente',
        'Transformando ideias em produtos conectados',

    ],
    speed: { type: 120, del: 70, pause: 2200, start: 500 },

    setLanguage(lang) {
        this.texts = Language.typing[lang] || Language.typing.pt;
        state.typingIndex = 0;
        state.charIndex = 0;
        state.isDeleting = false;
        const el = $('.typed-text');
        if (el) el.textContent = '';
    },

    start() {
        const el = $('.typed-text');
        if (!el || state.isTyping) return;
        state.isTyping = true;
        setTimeout(() => this.loop(), this.speed.start);
    },

    loop() {
        const el   = $('.typed-text');
        if (!el) return;
        const curr = this.texts[state.typingIndex];

        el.textContent = state.isDeleting
            ? curr.substring(0, state.charIndex - 1)
            : curr.substring(0, state.charIndex + 1);

        state.charIndex += state.isDeleting ? -1 : 1;

        let delay = state.isDeleting ? this.speed.del : this.speed.type;

        if (!state.isDeleting && state.charIndex === curr.length) {
            delay = this.speed.pause;
            state.isDeleting = true;
        } else if (state.isDeleting && state.charIndex === 0) {
            state.isDeleting  = false;
            state.typingIndex = (state.typingIndex + 1) % this.texts.length;
            delay = this.speed.start;
        }

        setTimeout(() => this.loop(), delay);
    }
};

// ============================================
// ANIMATE ON SCROLL
// ============================================

const AnimateOnScroll = {
    init() {
        const obs = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (!e.isIntersecting) return;
                const delay = parseInt(e.target.dataset.aosDelay || 0);
                setTimeout(() => e.target.classList.add('aos-animate'), delay);
                obs.unobserve(e.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -80px 0px' });

        $$('[data-aos]').forEach(el => obs.observe(el));
    }
};

// ============================================
// COUNTERS
// ============================================

const Counters = {
    run(el, attr) {
        const target = parseInt(el.getAttribute(attr)) || 0;
        const dur    = 2000;
        const start  = performance.now();
        const tick   = (now) => {
            const p = Math.min((now - start) / dur, 1);
            const e = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(e * target).toLocaleString();
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = target.toLocaleString();
        };
        requestAnimationFrame(tick);
    },

    watch(sectionId, selector, attr, flag) {
        const sec = $(sectionId);
        const els = $$(selector);
        if (!sec || !els.length) return;

        const obs = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (!e.isIntersecting || state[flag]) return;
                state[flag] = true;
                els.forEach(el => this.run(el, attr));
                obs.disconnect();
            });
        }, { threshold: 0.4 });

        obs.observe(sec);
    },

    init() {
        this.watch('#home',  '[data-count]',   'data-count',   'statsAnimated');
        this.watch('#about', '[data-counter]', 'data-counter', 'aboutAnimated');
    }
};

// ============================================
// SKILL BARS
// ============================================

const SkillBars = {
    init() {
        const sec = $('#skills');
        if (!sec) return;

        const obs = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (!e.isIntersecting || state.skillsAnimated) return;
                state.skillsAnimated = true;
                $$('.skill-level').forEach((el, i) => setTimeout(() => el.classList.add('animated'), i * 80));
                obs.disconnect();
            });
        }, { threshold: 0.3 });

        obs.observe(sec);
    }
};

// ============================================
// PROJECT FILTER
// ============================================

const ProjectFilter = {
    init() {
        $$('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const f = btn.dataset.filter;
                if (f === state.currentFilter) return;
                state.currentFilter = f;

                $$('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                $$('.project-card').forEach((card, i) => {
                    const cats    = card.dataset.category || '';
                    const matches = f === 'all' || cats.includes(f);
                    card.style.transition = `opacity .3s ease ${i * .04}s, transform .3s ease ${i * .04}s`;

                    if (matches) {
                        card.classList.remove('hidden');
                        card.style.opacity = '0';
                        card.style.transform = 'scale(.95)';
                        requestAnimationFrame(() => setTimeout(() => {
                            card.style.opacity   = '1';
                            card.style.transform = 'scale(1)';
                        }, 30));
                    } else {
                        card.style.opacity   = '0';
                        card.style.transform = 'scale(.95)';
                        setTimeout(() => card.classList.add('hidden'), 330);
                    }
                });
            });
        });
    }
};

// ============================================
// RADAR CHART
// ============================================

const RadarChart = {
    done: false,
    init() {
        const sec = $('#skills');
        if (!sec) return;

        const obs = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (!e.isIntersecting || this.done) return;
                this.done = true;
                this.render();
                obs.disconnect();
            });
        }, { threshold: 0.3 });

        obs.observe(sec);
    },
    render() {
        const canvas = $('#techRadarChart');
        if (!canvas) return;

        const labels = state.language === 'en'
            ? ['Embedded', 'FPGA & HDL', 'IoT & Auto.', 'Front-End', 'Data', 'Robotics']
            : ['Embarcados', 'FPGA & HDL', 'IoT & Auto.', 'Front-End', 'Dados', 'Robótica'];
        const values = [95, 85, 90, 88, 82, 92];
        const ctx = canvas.getContext('2d');
        const ratio = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const size = Math.max(260, Math.min(rect.width || 320, rect.height || 320));

        canvas.width = size * ratio;
        canvas.height = size * ratio;
        canvas.style.width = `${size}px`;
        canvas.style.height = `${size}px`;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, size, size);

        const styles = getComputedStyle(document.documentElement);
        const primary = styles.getPropertyValue('--primary').trim() || '#3B82F6';
        const secondary = styles.getPropertyValue('--secondary').trim() || '#06B6D4';
        const muted = styles.getPropertyValue('--text-muted').trim() || '#94A3B8';
        const center = size / 2;
        const radius = size * 0.32;
        const start = -Math.PI / 2;
        const angle = (Math.PI * 2) / labels.length;

        ctx.font = '11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let level = 1; level <= 4; level++) {
            const r = radius * (level / 4);
            ctx.beginPath();
            labels.forEach((_, i) => {
                const x = center + Math.cos(start + angle * i) * r;
                const y = center + Math.sin(start + angle * i) * r;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.strokeStyle = 'rgba(71,85,105,.35)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        labels.forEach((label, i) => {
            const a = start + angle * i;
            const x = center + Math.cos(a) * radius;
            const y = center + Math.sin(a) * radius;
            ctx.beginPath();
            ctx.moveTo(center, center);
            ctx.lineTo(x, y);
            ctx.strokeStyle = 'rgba(71,85,105,.28)';
            ctx.stroke();

            ctx.fillStyle = muted;
            ctx.fillText(label, center + Math.cos(a) * (radius + 34), center + Math.sin(a) * (radius + 26));
        });

        ctx.beginPath();
        values.forEach((value, i) => {
            const r = radius * (value / 100);
            const x = center + Math.cos(start + angle * i) * r;
            const y = center + Math.sin(start + angle * i) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(59,130,246,.16)';
        ctx.strokeStyle = primary;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();

        values.forEach((value, i) => {
            const r = radius * (value / 100);
            const x = center + Math.cos(start + angle * i) * r;
            const y = center + Math.sin(start + angle * i) * r;
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fillStyle = secondary;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#fff';
            ctx.stroke();
        });
    }
};

// ============================================
// GITHUB API
// ============================================

const GitHub = {
    user: 'ribamarmuniz',
    languageColors: {
        JavaScript: '#F7DF1E',
        TypeScript: '#3178C6',
        Python: '#38BDF8',
        C: '#10B981',
        'C++': '#00599C',
        CSS: '#8B5CF6',
        HTML: '#E34F26',
        VHDL: '#A78BFA',
        Verilog: '#F59E0B',
        Shell: '#94A3B8',
    },

    count(sel, target) {
        const el  = $(sel);
        if (!el) return;
        const dur  = 1800;
        const st   = performance.now();
        const tick = (now) => {
            const p = Math.min((now - st) / dur, 1);
            el.textContent = Math.round((1 - Math.pow(1 - p, 3)) * target);
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = target;
        };
        requestAnimationFrame(tick);
    },

    async fetchRepos() {
        const repos = [];
        let page = 1;

        while (page <= 5) {
            const res = await fetch(`https://api.github.com/users/${this.user}/repos?per_page=100&page=${page}`);
            if (!res.ok) throw new Error(`Repos: ${res.status}`);

            const data = await res.json();
            if (!Array.isArray(data) || data.length === 0) break;

            repos.push(...data);
            if (data.length < 100) break;
            page++;
        }

        return repos;
    },

    renderStats(user, repos, stars, forks) {
        this.count('#github-repos',     user.public_repos || repos.length || 0);
        this.count('#github-followers', user.followers    || 0);
        this.count('#github-stars',     stars);
        this.count('#github-forks',     forks);
    },

    async renderLanguages(repos) {
        const box = $('#github-languages');
        if (!box) return;

        const totals = {};
        const languageRepos = repos.filter(repo => repo.languages_url).slice(0, 100);
        const settled = await Promise.allSettled(languageRepos.map(repo => fetch(repo.languages_url).then(res => {
            if (!res.ok) throw new Error(`Languages: ${res.status}`);
            return res.json();
        })));

        settled.forEach(result => {
            if (result.status !== 'fulfilled') return;
            Object.entries(result.value).forEach(([lang, bytes]) => {
                totals[lang] = (totals[lang] || 0) + bytes;
            });
        });

        const totalBytes = Object.values(totals).reduce((sum, value) => sum + value, 0);
        const languages = Object.entries(totals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6);

        if (!totalBytes || languages.length === 0) {
            box.innerHTML = `<div class="github-error">${i18n('Nenhuma linguagem pública encontrada agora.', 'No public language data found right now.')}</div>`;
            return;
        }

        box.innerHTML = languages.map(([lang, bytes]) => {
            const pct = Math.max((bytes / totalBytes) * 100, 0.1);
            const color = this.languageColors[lang] || '#38BDF8';
            return `
                <div class="language-row">
                    <span class="language-name">${lang}</span>
                    <div class="language-track">
                        <div class="language-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div>
                    </div>
                    <span class="language-percent">${pct.toFixed(1)}%</span>
                </div>
            `;
        }).join('');
    },

    async fetch() {
        try {
            const [uRes, rRes] = await Promise.all([
                fetch(`https://api.github.com/users/${this.user}`),
                this.fetchRepos()
            ]);
            if (!uRes.ok) throw new Error(`User: ${uRes.status}`);

            const u = await uRes.json();
            const r = Array.isArray(rRes) ? rRes : [];
            const stars = r.reduce((a, x) => a + x.stargazers_count, 0);
            const forks = r.reduce((a, x) => a + x.forks_count, 0);

            this.renderStats(u, r, stars, forks);
            await this.renderLanguages(r);
        } catch {
            const box = $('#github-languages');
            if (box) box.innerHTML = `<div class="github-error">${i18n('Não foi possível consultar o GitHub agora.', 'Could not query GitHub right now.')}</div>`;
        }
    },

    init() {
        const sec = $('#github');
        if (!sec) return;
        const obs = new IntersectionObserver((entries) => {
            entries.forEach(e => { if (e.isIntersecting) { this.fetch(); obs.disconnect(); } });
        }, { threshold: 0.2 });
        obs.observe(sec);
    }
};

// ============================================
// CONTACT FORM
// ============================================

const ContactForm = {
    init() {
        const form = $('#contact-form');
        if (!form) return;
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn  = form.querySelector('button[type="submit"]');
            const orig = btn.innerHTML;
            const name = form.elements.name.value.trim();
            const email = form.elements.email.value.trim();
            const subject = form.elements.subject.value.trim();
            const message = form.elements.message.value.trim();
            const honey = form.elements._honey?.value.trim();
            const body = [
                `${i18n('Nome', 'Name')}: ${name}`,
                `E-mail: ${email}`,
                '',
                message
            ].join('\n');

            if (honey) return;

            btn.innerHTML = `<i class="fas fa-envelope-open-text"></i> ${i18n('Abrindo e-mail...', 'Opening e-mail...')}`;
            btn.disabled  = true;

            try {
                await navigator.clipboard?.writeText(`Para: ribamarcmuniz@gmail.com\n${i18n('Assunto', 'Subject')}: ${subject}\n\n${body}`);
            } catch {}

            try {
                window.location.href = `mailto:ribamarcmuniz@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                Toast.show(i18n('Seu app de e-mail foi aberto com a mensagem preenchida. Revise e clique em enviar.', 'Your e-mail app was opened with the message filled in. Review it and click send.'), 'success');
                form.reset();
            } catch {
                Toast.show(i18n('Não consegui abrir o e-mail. A mensagem foi copiada para você enviar para ribamarcmuniz@gmail.com.', 'I could not open your e-mail app. The message was copied so you can send it to ribamarcmuniz@gmail.com.'), 'error');
            } finally {
                setTimeout(() => {
                    btn.innerHTML = orig;
                    btn.disabled  = false;
                }, 600);
            }
        });
    }
};

ContactForm.fallbackEmail = 'ribamarcmuniz@gmail.com';
ContactForm.sendWithApi = async function(payload) {
    const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });

    if (res.status === 404 || res.status === 405 || res.status === 501 || res.status === 503) {
        return false;
    }

    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'contact-send-failed');
    }

    return true;
};
ContactForm.openMailClient = async function(subject, body) {
    try {
        await navigator.clipboard?.writeText(`Para: ${this.fallbackEmail}\n${i18n('Assunto', 'Subject')}: ${subject}\n\n${body}`);
    } catch {}

    window.location.href = `mailto:${this.fallbackEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};
ContactForm.init = function() {
    const form = $('#contact-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        const orig = btn.innerHTML;
        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim();
        const subject = form.elements.subject.value.trim();
        const message = form.elements.message.value.trim();
        const honey = form.elements._honey?.value.trim();
        const body = [
            `${i18n('Nome', 'Name')}: ${name}`,
            `E-mail: ${email}`,
            '',
            message
        ].join('\n');

        if (honey) return;

        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${i18n('Enviando...', 'Sending...')}`;
        btn.disabled = true;

        try {
            const sent = await this.sendWithApi({ name, email, subject, message });
            if (!sent) throw new Error('fallback');
            Toast.show(i18n('Mensagem enviada com sucesso. Responderei assim que possível.', 'Message sent successfully. I will reply as soon as possible.'), 'success');
            form.reset();
        } catch {
            await this.openMailClient(subject, body);
            Toast.show(i18n('Não consegui enviar direto agora, então abri seu app de e-mail com a mensagem preenchida.', 'Direct sending is not available right now, so I opened your e-mail app with the message filled in.'), 'success');
        } finally {
            setTimeout(() => {
                btn.innerHTML = orig;
                btn.disabled = false;
            }, 600);
        }
    });
};

// ============================================
// COPY EMAIL
// ============================================

const CopyEmail = {
    init() {
        $$('.copy-email-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const value = btn.dataset.copy;
                if (!value) return;

                try {
                    await navigator.clipboard.writeText(value);
                    Toast.show(i18n('E-mail copiado para a área de transferência.', 'E-mail copied to clipboard.'), 'success');
                } catch {
                    Toast.show(value, 'success');
                }
            });
        });
    }
};

const ExternalLinks = {
    init() {
        $$('a[target="_blank"]').forEach(link => {
            const rel = new Set((link.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
            rel.add('noopener');
            rel.add('noreferrer');
            link.setAttribute('rel', [...rel].join(' '));
        });
    }
};

// ============================================
// PROJECT DETAILS MODAL
// ============================================

const ProjectModal = {
    details: [
        {
            pt: [
                'Projeto aplicado da residência EmbarcaTech, desenvolvido para resolver um gargalo real em religadores da rede de distribuição: alternar remotamente entre o canal supervisório e o canal de configuração sem deslocamento físico de equipe técnica.',
                'A solução usa um sistema embarcado baseado em RP2040/Raspberry Pi Pico Zero, conversão RS-232/TTL com MAX3232, comunicação GPRS, leitura de frames DNP3 e controle de barramento com SN74HC244N para evitar colisões entre canais.',
                'O protótipo foi validado em laboratório com IEDs, sistema supervisório e software de parametrização do fabricante. Nos testes, manteve comunicação estável a 38.400 bps, executou comutação automática para configuração e retornou ao canal principal pelo pacote Reset Link.',
                'Além do firmware e da arquitetura eletrônica, o projeto envolveu montagem do hardware, projeto de PCB e invólucro impresso em 3D, com foco em viabilidade técnica para uso em campo e integração com equipamentos de diferentes fabricantes.'
            ],
            en: [
                'Applied project from the EmbarcaTech residency, created to solve a real operational bottleneck in distribution-grid reclosers: remotely switching between the supervisory channel and the configuration channel without sending a field team to the site.',
                'The solution uses an embedded system based on RP2040/Raspberry Pi Pico Zero, RS-232/TTL conversion with MAX3232, GPRS communication, DNP3 frame reading and SN74HC244N bus control to prevent collisions between channels.',
                'The prototype was validated in the lab with IEDs, a supervisory system and the manufacturer configuration software. During tests, it kept stable communication at 38,400 bps, switched automatically to the configuration channel and returned to the main channel through the Reset Link packet.',
                'Beyond firmware and electronics architecture, the project included hardware assembly, PCB design and a 3D-printed enclosure, with focus on technical viability for field use and integration with equipment from different manufacturers.'
            ]
        },
        {
            pt: [
                'Conjunto de estudos e projetos orientados da pós em Microeletrônica para Front-End Digital, com foco em lógica digital, fluxo de desenvolvimento HDL, síntese, simulação e validação em FPGA.',
                'A linha de trabalho inclui implementações como algoritmos de criptografia MD5 em FPGA, módulos digitais, máquinas de estados, datapaths e experimentos de arquitetura para consolidar conceitos de hardware reconfigurável.',
                'O objetivo é transformar especificações de alto nível em circuitos digitais verificáveis, documentados e preparados para síntese, aproximando teoria de sistemas digitais do fluxo prático usado em projetos de circuitos integrados.'
            ],
            en: [
                'Set of studies and guided projects from the Digital Front-End Microelectronics program, focused on digital logic, HDL development flow, synthesis, simulation and FPGA validation.',
                'This work line includes implementations such as MD5 cryptography algorithms on FPGA, digital modules, state machines, datapaths and architecture experiments to strengthen reconfigurable-hardware concepts.',
                'The goal is to transform high-level specifications into verifiable, documented and synthesis-ready digital circuits, connecting digital-systems theory with the practical flow used in integrated-circuit projects.'
            ]
        },
        {
            pt: [
                'Atuação como instrutor de robótica educacional para alunos de 8 a 15 anos, usando ferramentas de ensino apropriadas para introduzir lógica, resolução de problemas, programação em blocos e evolução gradual para Python, C e C++.',
                'As atividades envolvem Arduino, ESP32, sensores, automação de tarefas, IoT e construção de protótipos, sempre adaptando a complexidade ao nível da turma para manter aprendizado técnico com prática real.',
                'Também há preparação de equipes para competições em diferentes regiões do Brasil, com premiações em nível nacional e planejamento para participação internacional, conectando ensino, disciplina de projeto e desempenho competitivo.'
            ],
            en: [
                'Work as an educational robotics instructor for students aged 8 to 15, using suitable teaching tools to introduce logic, problem solving, block-based programming and gradual progression to Python, C and C++.',
                'Activities include Arduino, ESP32, sensors, task automation, IoT and prototype building, always adapting complexity to each class level so technical learning stays practical and accessible.',
                'The work also includes preparing teams for competitions across Brazil, with national-level awards and planning for international participation, connecting teaching, project discipline and competitive performance.'
            ]
        },
        {
            pt: [
                'Experiência prática com projetos de IoT e redes de sensores, incluindo monitoramento de temperatura, umidade, pressão, batimentos e outras grandezas físicas em aplicações conectadas.',
                'Os projetos combinam microcontroladores e microprocessadores com protocolos como MQTT, ESP-NOW, LoRa, Wi-Fi e BLE, além de integração com bancos de dados, APIs e dashboards para visualização em tempo real.',
                'Também inclui automação de tarefas, aquisição de dados, comunicação entre dispositivos e criação de interfaces de acompanhamento, cobrindo desde prototipagem embarcada até sistemas conectados mais completos.'
            ],
            en: [
                'Hands-on experience with IoT projects and sensor networks, including monitoring of temperature, humidity, pressure, heart rate and other physical variables in connected applications.',
                'Projects combine microcontrollers and microprocessors with protocols such as MQTT, ESP-NOW, LoRa, Wi-Fi and BLE, plus database, API and dashboard integration for real-time visualization.',
                'This also includes task automation, data acquisition, device-to-device communication and monitoring interfaces, covering everything from embedded prototyping to more complete connected systems.'
            ]
        },
        {
            pt: [
                'Portfólio web desenvolvido como uma aplicação estática moderna, com HTML, CSS e JavaScript organizados para apresentar perfil profissional, experiências, projetos, competências, GitHub dinâmico e contato.',
                'O sistema inclui tema claro/escuro, alto contraste, alternância PT/EN, responsividade para mobile, modal de projetos, integração com GitHub API, formulário com envio via API e fallback por e-mail, além de assets locais para reduzir dependências externas.',
                'A implementação prioriza performance, acessibilidade, semântica, estados de foco, adaptação visual em telas menores e preparação para deploy no GitHub Pages ou Vercel.'
            ],
            en: [
                'Web portfolio built as a modern static application, with HTML, CSS and JavaScript organized to present professional profile, experience, projects, skills, dynamic GitHub data and contact.',
                'The system includes light/dark theme, high contrast, PT/EN language toggle, mobile responsiveness, project modal, GitHub API integration, API-based contact form with e-mail fallback and local assets to reduce external dependencies.',
                'The implementation prioritizes performance, accessibility, semantic markup, focus states, visual adaptation on smaller screens and deployment readiness for GitHub Pages or Vercel.'
            ]
        },
        {
            pt: [
                'Área dedicada aos estudos em Data Science, construída a partir de cursos e práticas com Python, análise de dados, visualização, fundamentos de machine learning e ferramentas como Pandas e Power BI.',
                'O foco está em organizar dados, extrair indicadores, construir visualizações compreensíveis e aplicar raciocínio analítico em problemas técnicos, conectando software, automação e tomada de decisão baseada em dados.',
                'Também serve como base complementar para projetos embarcados e IoT, onde dados coletados por sensores podem alimentar dashboards, análises e modelos simples de apoio à operação.'
            ],
            en: [
                'Area dedicated to Data Science studies, built from courses and practice with Python, data analysis, visualization, machine-learning fundamentals and tools such as Pandas and Power BI.',
                'The focus is on organizing data, extracting indicators, building understandable visualizations and applying analytical thinking to technical problems, connecting software, automation and data-driven decisions.',
                'It also works as a complementary base for embedded and IoT projects, where sensor data can feed dashboards, analysis workflows and simple models for operational support.'
            ]
        }
    ],

    init() {
        this.modal = $('#project-modal');
        if (!this.modal) return;

        $$('.project-details-trigger').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const card = btn.closest('.project-card');
                if (card) this.open(card);
            });
        });

        $$('.project-repo-link').forEach(link => {
            link.addEventListener('click', (e) => {
                if (link.getAttribute('href') === '#') {
                    e.preventDefault();
                    Toast.show(i18n('Repositório ainda não vinculado. Envie o link depois que eu conecto aqui.', 'Repository not linked yet. Send me the link later and I will connect it here.'), 'success');
                }
            });
        });

        $$('[data-close-modal]').forEach(el => el.addEventListener('click', () => this.close()));
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.close();
        });
    },

    open(card) {
        const image = card.querySelector('.project-image img');
        const title = card.querySelector('.project-title')?.textContent.trim() || 'Projeto';
        const subtitle = card.querySelector('.project-subtitle')?.textContent.trim() || '';
        const description = card.querySelector('.project-description')?.textContent.trim() || '';
        const tech = [...card.querySelectorAll('.tech-badge')].map(el => el.textContent.trim());
        const cardIndex = [...$$('.project-card')].indexOf(card);
        const detail = this.details[cardIndex]?.[state.language] || [description];

        $('#project-modal-image').src = image?.getAttribute('src') || '';
        $('#project-modal-image').alt = image?.alt || title;
        $('#project-modal-title').textContent = title;
        $('#project-modal-subtitle').textContent = subtitle;
        $('#project-modal-description').innerHTML = detail
            .map((item, index) => `
                <div class="project-detail-block">
                    <h4>${this.escapeHTML(this.detailTitle(index, detail.length))}</h4>
                    <p>${this.escapeHTML(item)}</p>
                </div>
            `)
            .join('');
        $('#project-modal-tech').innerHTML = tech.map(item => `<span class="tech-badge">${item}</span>`).join('');

        this.modal.classList.add('active');
        this.modal.setAttribute('aria-hidden', 'false');
        document.documentElement.classList.add('modal-open');
        document.body.classList.add('modal-open');
        document.body.style.overflow = 'hidden';
    },

    close() {
        if (!this.modal?.classList.contains('active')) return;
        this.modal.classList.remove('active');
        this.modal.setAttribute('aria-hidden', 'true');
        document.documentElement.classList.remove('modal-open');
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
    },

    escapeHTML(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    detailTitle(index, total) {
        const pt = total >= 4
            ? ['Contexto', 'Solução técnica', 'Validação', 'Meu papel']
            : ['Contexto', 'Aplicação', 'Resultado'];
        const en = total >= 4
            ? ['Context', 'Technical solution', 'Validation', 'My role']
            : ['Context', 'Application', 'Outcome'];
        return (state.language === 'en' ? en : pt)[index] || i18n('Detalhe', 'Detail');
    }
};

// ============================================
// TOAST
// ============================================

const Toast = {
    show(msg, type = 'success', duration = 4500) {
        $('.notification')?.remove();

        const el  = document.createElement('div');
        const bg  = type === 'success'
            ? 'linear-gradient(135deg,#10B981,#059669)'
            : 'linear-gradient(135deg,#EF4444,#DC2626)';
        const ico = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';

        Object.assign(el.style, {
            position:'fixed', top:'100px', right:'20px',
            padding:'16px 22px', borderRadius:'14px',
            background: bg, color:'white',
            display:'flex', alignItems:'center', gap:'12px',
            zIndex:'10000', fontSize:'.92rem', fontWeight:'500',
            maxWidth:'400px', boxShadow:'0 10px 40px rgba(0,0,0,.3)',
            animation:'slideInRight .4s cubic-bezier(.34,1.56,.64,1)',
        });

        el.className  = 'notification';
        el.innerHTML  = `
            <i class="fas ${ico}"></i>
            <span>${msg}</span>
            <button class="notif-close"><i class="fas fa-times"></i></button>
        `;
        document.body.appendChild(el);

        const timer = setTimeout(() => {
            el.style.animation = 'slideOutRight .4s ease-out';
            setTimeout(() => el.remove(), 400);
        }, duration);

        el.querySelector('.notif-close').addEventListener('click', () => {
            clearTimeout(timer);
            el.remove();
        });
    },

    // Easter egg variant: darker, more styled
    showEaster(msg, icon) {
        $('.notification')?.remove();

        const el = document.createElement('div');
        Object.assign(el.style, {
            position:'fixed', bottom:'40px', left:'50%',
            transform:'translateX(-50%)',
            padding:'18px 28px', borderRadius:'16px',
            background:'linear-gradient(135deg,#0F172A,#1E293B)',
            border:'1px solid rgba(59,130,246,.3)',
            color:'#F8FAFC',
            display:'flex', alignItems:'center', gap:'14px',
            zIndex:'10000', fontSize:'.95rem', fontWeight:'500',
            maxWidth:'480px', width:'90%',
            boxShadow:'0 20px 60px rgba(0,0,0,.5), 0 0 0 1px rgba(59,130,246,.1)',
            animation:'slideInRight .4s cubic-bezier(.34,1.56,.64,1)',
            backdropFilter:'blur(20px)',
        });

        el.className = 'notification';
        el.innerHTML = `
            <div style="width:40px;height:40px;min-width:40px;background:linear-gradient(135deg,#3B82F6,#06B6D4);
                border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:1.1rem;">
                <i class="fas ${icon}"></i>
            </div>
            <div>
                <div style="font-size:.7rem;text-transform:uppercase;letter-spacing:2px;color:#3B82F6;margin-bottom:4px;">
                    dev.log()
                </div>
                <span>${msg}</span>
            </div>
            <button class="notif-close" style="margin-left:auto;"><i class="fas fa-times"></i></button>
        `;
        document.body.appendChild(el);

        const timer = setTimeout(() => {
            el.style.animation = 'slideOutRight .4s ease-out';
            setTimeout(() => el.remove(), 400);
        }, 5000);

        el.querySelector('.notif-close').addEventListener('click', () => {
            clearTimeout(timer);
            el.remove();
        });
    }
};

// ============================================
// EASTER EGG — QUADRUPLE LEFT CLICK
// ============================================

// ============================================
// LAZY IMAGES
// ============================================

const LazyImages = {
    init() {
        $$('img[data-fallback]').forEach(img => {
            img.addEventListener('error', () => {
                if (img.dataset.fallbackApplied === 'true') return;
                img.dataset.fallbackApplied = 'true';
                img.src = img.dataset.fallback;
            });
        });

        if (!('IntersectionObserver' in window)) return;
        const obs = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (!e.isIntersecting) return;
                e.target.style.opacity = '1';
                obs.unobserve(e.target);
            });
        }, { rootMargin: '200px' });

        $$('img').forEach(img => {
            img.style.transition = 'opacity .5s ease';
            if (!img.complete) {
                img.style.opacity = '0';
                img.addEventListener('load', () => { img.style.opacity = '1'; });
            }
            obs.observe(img);
        });
    }
};

const Manifest = {
    init() {
        if (!/^https?:$/.test(window.location.protocol)) return;
        if ($('link[rel="manifest"]')) return;

        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = 'manifest.webmanifest';
        document.head.appendChild(link);
    }
};

// ============================================
// BOOT
// ============================================

function injectStyles() {
    if ($('#runtime-styles')) return;

    const style = document.createElement('style');
    style.id = 'runtime-styles';
    style.textContent = `
        @keyframes slideInRight {
            from { opacity: 0; transform: translateY(-8px); }
            to { opacity: 1; transform: translateY(0); }
        }

        @keyframes slideOutRight {
            from { opacity: 1; transform: translateY(0); }
            to { opacity: 0; transform: translateY(-8px); }
        }
    `;
    document.head.appendChild(style);
}

document.addEventListener('DOMContentLoaded', () => {
    injectStyles();
    Theme.init();
    Contrast.init();
    Language.init();
    Navbar.init();
    ScrollTop.init();
    ProjectFilter.init();
    SkillBars.init();
    RadarChart.init();
    ContactForm.init();
    CopyEmail.init();
    ExternalLinks.init();
    ProjectModal.init();
    LazyImages.init();
    Manifest.init();
    EasterEgg.init();
    GitHub.init();
    Preloader.init();
});
