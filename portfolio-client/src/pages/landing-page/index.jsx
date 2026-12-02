import { useState } from 'react'
import './LandingPage.css'

const content = {
	ja: {
		nav: ['プラットフォームについて', '特徴', '学生の声', 'よくある質問'],
		login: 'ログイン',
		contact: 'お問い合わせ',
		tag: 'JAPAN DIGITAL UNIVERSITY',
		heroTitle: '未来のIT人材と、',
		heroAccent: '出会う場所。',
		heroDesc: 'JDU Portfolioは、日本企業とJapan Digital Universityの学生をつなぐ人材発見プラットフォームです。学生のスキル、経験、プロジェクトを一つの場所で確認できます。',
		explore: 'プラットフォームを見る',
		learn: '詳しく見る',
		trusted: '日本企業と未来のIT人材をつなぐ',
		aboutLabel: 'ABOUT THE PLATFORM',
		aboutTitle: '才能を見つける。可能性を広げる。',
		aboutDesc: '学生一人ひとりのスキル、学歴、経験、プロジェクトを確認し、採用に最適な人材を見つけることができます。',
		featuresLabel: 'WHY JDU PORTFOLIO',
		featuresTitle: '採用に必要な情報を、ひとつの場所に。',
		featuresDesc: '学生のプロフィールを詳しく確認し、効率的に候補者を見つけましょう。',
		features: [
			['01', '詳細なプロフィール', '学生の基本情報、学歴、職歴、インターンシップ経験を確認できます。'],
			['02', '技術スキル', 'プログラミング言語、フレームワーク、ツールなどのスキルを確認できます。'],
			['03', '語学力', 'JLPTレベルや英語力など、語学能力を把握できます。'],
			['04', 'プロジェクト・実績', '学生が開発したプロジェクトや実際の成果を確認できます。'],
			['05', '検索・フィルター', 'スキル、語学力、経験などの条件で学生を検索できます。'],
			['06', '候補者管理', '気になる学生をお気に入りに追加し、候補者を整理できます。'],
		],
		showcaseLabel: 'MEET THE TALENT',
		showcaseTitle: '未来をつくる学生たち。',
		showcaseDesc: 'さまざまな技術と経験を持つJDUの学生をご紹介します。',
		viewProfile: 'プロフィールを見る',
		testimonialLabel: 'COMMUNITY VOICES',
		studentTitle: '学生の声',
		recruiterTitle: '企業・採用担当者の声',
		studentDesc: 'JDU Portfolioを利用する学生の体験。',
		recruiterDesc: '採用担当者や企業からのフィードバック。',
		ctaTitle: '次世代のIT人材を、ここから。',
		ctaDesc: 'JDUの学生と出会い、新しい可能性を見つけましょう。',
		contactTitle: 'お問い合わせ',
		contactDesc: 'JDUとのパートナーシップや採用について、お気軽にお問い合わせください。',
		name: 'お名前',
		company: '会社名',
		email: 'メールアドレス',
		message: 'お問い合わせ内容',
		send: '送信する',
		success: 'お問い合わせありがとうございます！',
		faqLabel: 'FAQ',
		faqTitle: 'よくある質問',
		faq: [
			['JDU Portfolioとは何ですか？', 'Japan Digital Universityの学生のプロフィール、スキル、プロジェクトなどを確認できる人材発見プラットフォームです。'],
			['誰がプラットフォームを利用できますか？', 'JDUがアカウントを発行した企業担当者および採用担当者が利用できます。'],
			['企業はどのように学生を探せますか？', 'スキル、語学力、経験などの条件を使って学生を検索・フィルタリングできます。'],
			['学生プロフィールにはどのような情報がありますか？', '基本情報、学歴、職歴、ハードスキル、ソフトスキル、語学力、プロジェクト、履歴書などを確認できます。'],
			['学生のプロジェクトや技術スキルを確認できますか？', 'はい。学生が登録したプロジェクト、技術スキル、開発経験などを確認できます。'],
			['JDUのパートナー企業になるにはどうすればよいですか？', 'お問い合わせフォームからご連絡ください。JDUの担当者がご案内いたします。'],
			['採用担当者の利用は無料ですか？', '利用条件や詳細については、JDUまでお問い合わせください。'],
			['既存の採用担当者はどうやってログインできますか？', 'JDUから発行されたアカウントを使ってログインできます。'],
		],
		footerDesc: '日本企業とJDUの未来のIT人材をつなぐ。',
		footerLinks: ['プラットフォーム', '特徴', 'お問い合わせ'],
		stats: ['登録学生', 'パートナー企業', 'プロジェクト', '技術スキル'],
		howTitle: 'シンプルな3ステップ',
		how: [
			['01', '学生を探す', 'スキルや経験などの条件で学生を検索します。'],
			['02', 'プロフィールを確認', '学歴、技術スキル、語学力、プロジェクトを確認します。'],
			['03', 'つながる', '気になる学生を保存し、採用に向けて連絡します。'],
		],
	},
	en: {
		nav: ['About', 'Features', 'Testimonials', 'FAQ'],
		login: 'Recruiter Login',
		contact: 'Contact Us',
		tag: 'JAPAN DIGITAL UNIVERSITY',
		heroTitle: 'Discover talent.',
		heroAccent: 'Build the future.',
		heroDesc: 'JDU Portfolio connects Japanese companies with talented students from Japan Digital University. Explore their skills, experience, education, and projects in one place.',
		explore: 'Explore Platform',
		learn: 'Learn More',
		trusted: 'Connecting Japanese companies with future IT talent',
		aboutLabel: 'ABOUT THE PLATFORM',
		aboutTitle: 'Discover talent. Unlock potential.',
		aboutDesc: 'Explore each student’s skills, education, professional experience, and projects to find the right talent for your organization.',
		featuresLabel: 'WHY JDU PORTFOLIO',
		featuresTitle: 'Everything you need to discover talent.',
		featuresDesc: 'Get a comprehensive view of each student and make informed recruitment decisions.',
		features: [
			['01', 'Professional Profiles', 'Explore personal information, educational background, work experience, and internships.'],
			['02', 'Technical Skills', 'Review programming languages, frameworks, tools, and technical expertise.'],
			['03', 'Language Proficiency', 'Discover Japanese proficiency through JLPT levels and English language skills.'],
			['04', 'Projects & Achievements', 'Explore student projects, practical experience, and development achievements.'],
			['05', 'Smart Search & Filters', 'Find candidates based on technical skills, language levels, and experience.'],
			['06', 'Candidate Shortlisting', 'Save interesting profiles and organize your potential candidates.'],
		],
		showcaseLabel: 'MEET THE TALENT',
		showcaseTitle: 'Meet the next generation of IT talent.',
		showcaseDesc: 'Discover talented students with diverse technical skills and experience.',
		viewProfile: 'View Profile',
		testimonialLabel: 'COMMUNITY VOICES',
		studentTitle: 'Student Stories',
		recruiterTitle: 'Recruiter Feedback',
		studentDesc: 'Experiences from students at Japan Digital University.',
		recruiterDesc: 'What recruiters and companies say about the platform.',
		ctaTitle: 'Your next great hire starts here.',
		ctaDesc: 'Connect with talented JDU students and discover new possibilities.',
		contactTitle: 'Let’s Work Together',
		contactDesc: 'Interested in partnering with JDU or discovering our talent? Get in touch.',
		name: 'Full Name',
		company: 'Company Name',
		email: 'Business Email',
		message: 'Your Message',
		send: 'Send Message',
		success: 'Thank you! Your message has been received (demo).',
		faqLabel: 'FAQ',
		faqTitle: 'Frequently Asked Questions',
		faq: [
			['What is JDU Portfolio?', 'JDU Portfolio is a talent discovery platform where companies can explore the profiles, skills, and projects of Japan Digital University students.'],
			['Who can access the platform?', 'The platform is available to recruiters and company representatives who have received an account from JDU.'],
			['How can companies find students?', 'Recruiters can search and filter students based on skills, language proficiency, experience, and other criteria.'],
			['What information is available in student profiles?', 'Profiles include personal information, education, work experience, hard and soft skills, language proficiency, projects, and CVs.'],
			['Can recruiters view student projects and technical skills?', 'Yes. Recruiters can review registered student projects, technical skills, and development experience.'],
			['How can a company become a JDU partner?', 'Please contact us through the inquiry form. The JDU team will provide further information.'],
			['Is the platform free for recruiters?', 'Please contact Japan Digital University for information about access conditions and usage.'],
			['How can existing recruiters log in?', 'Existing recruiters can sign in using the account credentials provided by JDU.'],
		],
		footerDesc: 'Connecting Japanese companies with the next generation of IT talent.',
		footerLinks: ['Platform', 'Features', 'Contact'],
		stats: ['Registered Students', 'Partner Companies', 'Projects', 'Technical Skills'],
		howTitle: 'How it works',
		how: [
			['01', 'Discover Students', 'Search for students using skills, experience, and other criteria.'],
			['02', 'Explore Profiles', 'Review education, technical skills, language proficiency, and projects.'],
			['03', 'Connect & Shortlist', 'Save promising candidates and connect with potential talent.'],
		],
	},
}

const students = [
	{ name: 'Haruto Sato', role: 'Frontend Developer', jlpt: 'JLPT N2', skills: ['React', 'JavaScript', 'TypeScript'], initials: 'HS', color: 'blue' },
	{ name: 'Yuki Tanaka', role: 'Backend Developer', jlpt: 'JLPT N1', skills: ['Python', 'FastAPI', 'PostgreSQL'], initials: 'YT', color: 'purple' },
	{ name: 'Akira Suzuki', role: 'Full Stack Developer', jlpt: 'JLPT N2', skills: ['React', 'Node.js', 'Docker'], initials: 'AS', color: 'orange' },
]

const stats = [
	['500+', 0],
	['20+', 1],
	['150+', 2],
	['40+', 3],
]

const studentReviews = [
	{ name: 'Demo Student', role: 'Software Engineering Student', text: 'JDU Portfolio gives me an opportunity to present my technical skills and projects to Japanese companies.', initials: 'DS' },
	{ name: 'Demo Student', role: 'Frontend Developer Student', text: 'Having all my experience and projects in one profile makes it easier to showcase my abilities.', initials: 'ST' },
	{ name: 'Demo Student', role: 'IT Management Student', text: 'A useful platform for connecting students with companies and discovering career opportunities.', initials: 'IT' },
]

const recruiterReviews = [
	{ name: 'Demo Recruiter', role: 'HR Manager · Japanese Company', text: 'It is convenient to review student profiles, technical skills, and language proficiency in one place.', initials: 'DR' },
	{ name: 'Demo Recruiter', role: 'Talent Acquisition', text: 'The ability to search and filter candidates helps us discover relevant talent more efficiently.', initials: 'TA' },
	{ name: 'Demo Recruiter', role: 'Engineering Manager', text: 'Student projects and technical profiles provide useful insights into their practical abilities.', initials: 'EM' },
]

const FeatureIcon = ({ index }) => {
	const icons = ['◈', '</>', '文', '↗', '⌕', '♡']
	return <span className='lp-feature-icon'>{icons[index]}</span>
}

export function LandingPage() {
	const [language, setLanguage] = useState('ja')
	const [activeFaq, setActiveFaq] = useState(0)
	const [sent, setSent] = useState(false)
	const t = content[language]

	const submitContact = e => {
		e.preventDefault()
		setSent(true)
		e.target.reset()
	}

	return (
		<div className='landing-page' id='top'>
			{/* HEADER */}
			<header className='lp-header'>
				<a href='#top' className='lp-brand'>
					<img src='/src/assets/logo.png' alt='JDU Logo' />
					<span>
						JDU <b>PORTFOLIO</b>
					</span>
				</a>

				<nav className='lp-nav'>
					<a href='#about'>{t.nav[0]}</a>
					<a href='#features'>{t.nav[1]}</a>
					<a href='#testimonials'>{t.nav[2]}</a>
					<a href='#faq'>{t.nav[3]}</a>
				</nav>

				<div className='lp-header-actions'>
					<div className='lp-language'>
						<button className={language === 'ja' ? 'active' : ''} onClick={() => setLanguage('ja')}>
							JP
						</button>
						<span>/</span>
						<button className={language === 'en' ? 'active' : ''} onClick={() => setLanguage('en')}>
							EN
						</button>
					</div>
					<a href='https://portfolio.jdu.uz' className='lp-login'>
						{t.login} <span>↗</span>
					</a>
				</div>
			</header>

			<main>
				{/* HERO */}
				<section className='lp-hero'>
					<div className='lp-hero-content '>
						<div className='lp-eyebrow'>
							<span></span>
							{t.tag}
						</div>
						<h1>
							{t.heroTitle}
							<br />
							<span>{t.heroAccent}</span>
						</h1>
						<p>{t.heroDesc}</p>
						<div className='lp-hero-actions'>
							<a href='#about' className='lp-btn lp-btn-primary'>
								{t.explore} <span>→</span>
							</a>
							<a href='#contact' className='lp-btn lp-btn-outline'>
								{t.contact} <span>↗</span>
							</a>
						</div>
						<div className='lp-trust'>
							<span className='lp-trust-line'></span>
							{t.trusted}
						</div>
					</div>

					<div className='lp-hero-visual'>
						<div className='lp-visual-glow'></div>
						<div className='lp-dashboard'>
							<div className='lp-dashboard-top'>
								<div>
									<span className='lp-dot'></span>
									<span className='lp-dot'></span>
									<span className='lp-dot'></span>
								</div>
								<span>JDU TALENT DIRECTORY</span>
								<span className='lp-dashboard-menu'>•••</span>
							</div>
							<div className='lp-dashboard-body'>
								<div className='lp-dash-heading'>
									<div>
										<small>DISCOVER TALENT</small>
										<h3>Student Directory</h3>
									</div>
									<span className='lp-dash-count'>500+ Students</span>
								</div>
								<div className='lp-search-demo'>
									<span>⌕</span> Search by skills, name or experience...
								</div>
								<div className='lp-filter-demo'>
									<span>All Skills</span>
									<span>JLPT Level⌄</span>
									<span>Experience⌄</span>
								</div>
								{students.slice(0, 3).map(student => (
									<div className='lp-mini-student' key={student.name}>
										<div className={`lp-avatar ${student.color}`}>{student.initials}</div>
										<div className='lp-mini-info'>
											<b>{student.name}</b>
											<span>{student.role}</span>
											<small>{student.skills.join(' · ')}</small>
										</div>
										<span className='lp-jlpt'>{student.jlpt}</span>
									</div>
								))}
							</div>
							<div className='lp-dashboard-footer'>
								<span>◈</span> Japan Digital University <span>● LIVE DEMO</span>
							</div>
						</div>
						<div className='lp-float-card lp-float-top'>
							<span>✓</span>
							<div>
								<b>Talent discovery</b>
								<small>Made simple</small>
							</div>
						</div>
						<div className='lp-float-card lp-float-bottom'>
							<div className='lp-float-icon'>文</div>
							<div>
								<b>JLPT N1 – N3</b>
								<small>Language proficiency</small>
							</div>
						</div>
					</div>
					<div className='lp-hero-bottom'>
						JAPAN DIGITAL UNIVERSITY <span>UZBEKISTAN · JAPAN</span>
					</div>
				</section>

				{/* STATS */}
				<section className='lp-stats'>
					{stats.map(([value, index]) => (
						<div className='lp-stat' key={index}>
							<strong>{value}</strong>
							<span>{t.stats[index]}</span>
						</div>
					))}
					<p className='lp-stat-note'>* Illustrative demo statistics</p>
				</section>

				{/* ABOUT */}
				<section className='lp-section lp-about' id='about'>
					<div className='lp-section-heading'>
						<span className='lp-section-label'>{t.aboutLabel}</span>
						<h2>{t.aboutTitle}</h2>
						<p>{t.aboutDesc}</p>
					</div>
					<div className='lp-about-grid'>
						<div className='lp-about-card lp-about-main'>
							<div className='lp-about-number'>01 / DISCOVER</div>
							<div className='lp-about-art'>
								<div className='lp-art-circle'></div>
								<div className='lp-art-person'>人</div>
								<div className='lp-art-tag'>JDU TALENT</div>
								<div className='lp-art-lines'></div>
							</div>
							<h3>One platform. A world of potential.</h3>
							<p>Explore a diverse community of aspiring IT professionals educated at Japan Digital University.</p>
						</div>
						<div className='lp-about-side'>
							<div className='lp-about-card lp-about-small'>
								<span className='lp-small-icon'>◎</span>
								<h3>Built for recruiters</h3>
								<p>Discover candidates and review their professional backgrounds with ease.</p>
							</div>
							<div className='lp-about-card lp-about-small lp-about-blue'>
								<span className='lp-small-icon'>↗</span>
								<h3>Connecting Japan & Uzbekistan</h3>
								<p>Building professional connections between companies and future IT talent.</p>
							</div>
						</div>
					</div>
				</section>

				{/* FEATURES */}
				<section className='lp-section lp-features' id='features'>
					<div className='lp-section-heading'>
						<span className='lp-section-label'>{t.featuresLabel}</span>
						<h2>{t.featuresTitle}</h2>
						<p>{t.featuresDesc}</p>
					</div>
					<div className='lp-feature-grid'>
						{t.features.map((feature, i) => (
							<div className='lp-feature-card' key={feature[0]}>
								<div className='lp-feature-top'>
									<FeatureIcon index={i} />
									<span>{feature[0]}</span>
								</div>
								<h3>{feature[1]}</h3>
								<p>{feature[2]}</p>
								<div className='lp-feature-arrow'>↗</div>
							</div>
						))}
					</div>
				</section>

				{/* HOW IT WORKS */}
				<section className='lp-section lp-how'>
					<div className='lp-section-heading'>
						<span className='lp-section-label'>SIMPLE PROCESS</span>
						<h2>{t.howTitle}</h2>
					</div>
					<div className='lp-how-grid'>
						{t.how.map((item, i) => (
							<div className='lp-how-card' key={item[0]}>
								<span>{item[0]}</span>
								<div className='lp-how-line'></div>
								<h3>{item[1]}</h3>
								<p>{item[2]}</p>
							</div>
						))}
					</div>
				</section>

				{/* STUDENT SHOWCASE */}
				<section className='lp-section lp-showcase'>
					<div className='lp-section-heading lp-heading-row'>
						<div>
							<span className='lp-section-label'>{t.showcaseLabel}</span>
							<h2>{t.showcaseTitle}</h2>
							<p>{t.showcaseDesc}</p>
						</div>
						<a href='https://portfolio.jdu.uz' className='lp-text-link'>
							{t.viewProfile} ↗
						</a>
					</div>
					<div className='lp-student-grid'>
						{students.map((student, i) => (
							<div className='lp-student-card' key={student.name}>
								<div className={`lp-student-cover cover-${i}`}></div>
								<div className={`lp-student-avatar lp-avatar ${student.color}`}>{student.initials}</div>
								<div className='lp-student-info'>
									<span className='lp-student-status'>JDU STUDENT</span>
									<h3>{student.name}</h3>
									<p>{student.role}</p>
									<div className='lp-student-tags'>
										{student.skills.map(skill => (
											<span key={skill}>{skill}</span>
										))}
									</div>
									<div className='lp-student-bottom'>
										<span>{student.jlpt}</span>
										<span>Demo profile ↗</span>
									</div>
								</div>
							</div>
						))}
					</div>
					<p className='lp-demo-note'>* Student profiles and names shown above are fictional demo content.</p>
				</section>

				{/* TESTIMONIALS */}
				<section className='lp-section lp-testimonials' id='testimonials'>
					<div className='lp-section-heading'>
						<span className='lp-section-label'>{t.testimonialLabel}</span>
						<h2>
							{t.studentTitle} & {t.recruiterTitle}
						</h2>
					</div>
					<div className='lp-review-group'>
						<div className='lp-review-heading'>
							<div>
								<h3>{t.studentTitle}</h3>
								<p>{t.studentDesc}</p>
							</div>
							<span>01 / 02</span>
						</div>
						<div className='lp-marquee'>
							<div className='lp-marquee-track lp-marquee-left'>
								{[...studentReviews, ...studentReviews].map((review, i) => (
									<div className='lp-review-card' key={i}>
										<div className='lp-review-stars'>★★★★★</div>
										<p>“{review.text}”</p>
										<div className='lp-review-author'>
											<div className='lp-review-avatar'>{review.initials}</div>
											<div>
												<b>{review.name}</b>
												<span>{review.role}</span>
											</div>
										</div>
									</div>
								))}
							</div>
						</div>
					</div>
					<div className='lp-review-group'>
						<div className='lp-review-heading'>
							<div>
								<h3>{t.recruiterTitle}</h3>
								<p>{t.recruiterDesc}</p>
							</div>
							<span>02 / 02</span>
						</div>
						<div className='lp-marquee'>
							<div className='lp-marquee-track lp-marquee-right'>
								{[...recruiterReviews, ...recruiterReviews].map((review, i) => (
									<div className='lp-review-card' key={i}>
										<div className='lp-review-stars'>★★★★★</div>
										<p>“{review.text}”</p>
										<div className='lp-review-author'>
											<div className='lp-review-avatar recruiter'>{review.initials}</div>
											<div>
												<b>{review.name}</b>
												<span>{review.role}</span>
											</div>
										</div>
									</div>
								))}
							</div>
						</div>
					</div>
					<p className='lp-demo-note'>* All testimonials are fictional examples for demonstration purposes.</p>
				</section>

				{/* CTA */}
				<section className='lp-cta'>
					<div className='lp-cta-decoration'></div>
					<span className='lp-section-label'>YOUR NEXT CONNECTION STARTS HERE</span>
					<h2>{t.ctaTitle}</h2>
					<p>{t.ctaDesc}</p>
					<div className='lp-cta-actions'>
						<a href='https://portfolio.jdu.uz' className='lp-btn lp-btn-white'>
							{t.login} ↗
						</a>
						<a href='#contact' className='lp-btn lp-btn-ghost'>
							{t.contact} →
						</a>
					</div>
				</section>

				{/* FAQ */}
				<section className='lp-section lp-faq' id='faq'>
					<div className='lp-faq-intro'>
						<span className='lp-section-label'>{t.faqLabel}</span>
						<h2>{t.faqTitle}</h2>
						<p>Everything you need to know about JDU Portfolio.</p>
					</div>
					<div className='lp-faq-list'>
						{t.faq.map((item, i) => (
							<div className={`lp-faq-item ${activeFaq === i ? 'open' : ''}`} key={i}>
								<button onClick={() => setActiveFaq(activeFaq === i ? -1 : i)}>
									<span>{String(i + 1).padStart(2, '0')}</span>
									<b>{item[0]}</b>
									<strong>{activeFaq === i ? '−' : '+'}</strong>
								</button>
								{activeFaq === i && <p>{item[1]}</p>}
							</div>
						))}
					</div>
				</section>

				{/* CONTACT */}
				<section className='lp-section lp-contact' id='contact'>
					<div className='lp-contact-info'>
						<span className='lp-section-label'>GET IN TOUCH</span>
						<h2>{t.contactTitle}</h2>
						<p>{t.contactDesc}</p>
						<div className='lp-contact-detail'>
							<span>◎</span>
							<div>
								<b>Japan Digital University</b>
								<small>Uzbekistan · Japan</small>
							</div>
						</div>
					</div>
					<form className='lp-contact-form' onSubmit={submitContact}>
						<div className='lp-form-row'>
							<label>
								{t.name}
								<input required placeholder={t.name} />
							</label>
							<label>
								{t.company}
								<input required placeholder={t.company} />
							</label>
						</div>
						<label>
							{t.email}
							<input type='email' required placeholder='name@company.com' />
						</label>
						<label>
							{t.message}
							<textarea required rows='4' placeholder={t.message}></textarea>
						</label>
						<button className='lp-btn lp-btn-primary' type='submit'>
							{t.send} <span>→</span>
						</button>
						{sent && <p className='lp-success'>{t.success}</p>}
					</form>
				</section>
			</main>

			{/* FOOTER */}
			<footer className='lp-footer'>
				<div className='lp-footer-top'>
					<div className='lp-footer-brand'>
						<a href='#top' className='lp-brand'>
							<img src='/assets/logo.png' alt='JDU Logo' />
							<span>
								JDU <b>PORTFOLIO</b>
							</span>
						</a>
						<p>{t.footerDesc}</p>
					</div>
					<div className='lp-footer-links'>
						<b>EXPLORE</b>
						<a href='#about'>{t.footerLinks[0]}</a>
						<a href='#features'>{t.footerLinks[1]}</a>
						<a href='#contact'>{t.footerLinks[2]}</a>
					</div>
					<div className='lp-footer-links'>
						<b>FOR RECRUITERS</b>
						<a href='https://portfolio.jdu.uz'>{t.login} ↗</a>
						<a href='#faq'>FAQ</a>
					</div>
				</div>
				<div className='lp-footer-bottom'>
					<span>© {new Date().getFullYear()} Japan Digital University. All rights reserved.</span>
					<span>JAPAN × UZBEKISTAN</span>
				</div>
			</footer>
		</div>
	)
}
