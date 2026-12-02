import { faBars, faBuilding, faCheck, faChevronDown, faHandshake, faLanguage, faLaptopCode, faQuoteLeft, faShieldHalved, faUserGraduate, faXmark } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import './LandingPage.css'
import { LANGUAGES, landingContent } from './mock.js'

/* ---------- デフォルト言語（日本語） ---------- */
// mock.js の LANGUAGES から「JP」のコードを自動取得（見つからなければ 'ja'）
const DEFAULT_LANG = LANGUAGES.find(l => l.label === 'JP')?.code ?? 'ja'
const LANG_CHOSEN_KEY = 'lp2-lang-chosen'

/* ---------- ダミーデータ（本番データに置き換えてください） ---------- */
const STAT_VALUES = ['500+', '80+', 'N5–N1', '120+']
const ABOUT_ICONS = [faLaptopCode, faLanguage, faShieldHalved, faHandshake]
const PEOPLE = [
	{ name: 'Aziza Karimova', type: 'student', hue: 222, photo: 'https://randomuser.me/api/portraits/women/44.jpg' },
	{ name: 'Javlon Rahimov', type: 'student', hue: 160, photo: 'https://randomuser.me/api/portraits/men/32.jpg' },
	{ name: 'Dilnoza Yusupova', type: 'student', hue: 330, photo: 'https://randomuser.me/api/portraits/women/68.jpg' },
	{ name: 'Hiroshi Tanaka', type: 'recruiter', hue: 12, photo: 'https://randomuser.me/api/portraits/men/75.jpg' },
	{ name: 'Yuki Sato', type: 'recruiter', hue: 275, photo: 'https://randomuser.me/api/portraits/women/12.jpg' },
	{ name: 'Kenji Yamamoto', type: 'recruiter', hue: 38, photo: 'https://randomuser.me/api/portraits/men/52.jpg' },
]

// ヒーローカードのサンプル職種（言語別）
const SAMPLE_ROLE = {
	ja: 'フロントエンド開発者',
	en: 'Frontend developer',
}

const initials = name =>
	name
		.split(' ')
		.map(p => p[0])
		.join('')
		.slice(0, 2)

/* TODO: バックエンドのエンドポイントが完成したら axios.post(...) に置き換える */
async function submitAccessRequest(data) {
	await new Promise(resolve => setTimeout(resolve, 800))
	console.log('Access request:', data)
}

/* ---------- 小さなコンポーネント ---------- */
function Avatar({ name, hue, src, size = 44 }) {
	const [failed, setFailed] = useState(false)
	const showImg = src && !failed

	return (
		<span className='lp-avatar' style={{ '--h': hue, width: size, height: size }}>
			{showImg ? <img src={src} alt='' loading='lazy' onError={() => setFailed(true)} /> : initials(name)}
		</span>
	)
}

function TestimonialCard({ person, item, hidden }) {
	return (
		<figure className='lp-quote' aria-hidden={hidden || undefined}>
			<FontAwesomeIcon icon={faQuoteLeft} className='lp-quote-mark' />
			<blockquote>{item.text}</blockquote>
			<figcaption>
				<Avatar name={person.name} hue={person.hue} src={person.photo} />
				<span>
					<strong>{person.name}</strong>
					<small>{item.role}</small>
				</span>
			</figcaption>
		</figure>
	)
}

function Marquee({ entries, reverse }) {
	// 2倍に複製：-50% 移動で途切れない無限ループになる
	const doubled = [...entries, ...entries]
	return (
		<div className='lp-marquee'>
			<div className={`lp-marquee-track${reverse ? ' is-reverse' : ''}`}>
				{doubled.map((entry, i) => (
					<TestimonialCard key={i} person={entry.person} item={entry.item} hidden={i >= entries.length} />
				))}
			</div>
		</div>
	)
}

function FaqItem({ q, a, open, onToggle, id }) {
	return (
		<div className={`lp-faq-item${open ? ' is-open' : ''}`}>
			<h3>
				<button type='button' aria-expanded={open} aria-controls={`faq-${id}`} onClick={onToggle}>
					<span>{q}</span>
					<FontAwesomeIcon icon={faChevronDown} />
				</button>
			</h3>
			<div className='lp-faq-panel' id={`faq-${id}`} role='region'>
				<div>
					<p>{a}</p>
				</div>
			</div>
		</div>
	)
}

function AccessForm({ c }) {
	const [status, setStatus] = useState('idle') // idle | success | error
	const {
		register,
		handleSubmit,
		reset,
		formState: { errors, isSubmitting },
	} = useForm({ defaultValues: { name: '', company: '', email: '', message: '' } })

	const onSubmit = async values => {
		setStatus('idle')
		try {
			await submitAccessRequest(values)
			setStatus('success')
			reset()
		} catch {
			setStatus('error')
		}
	}

	return (
		<form className='lp-form' onSubmit={handleSubmit(onSubmit)} noValidate>
			<div className='lp-field'>
				<label htmlFor='lp-name'>{c.name}</label>
				<input id='lp-name' {...register('name', { required: c.required })} aria-invalid={!!errors.name} />
				{errors.name && <span className='lp-error'>{errors.name.message}</span>}
			</div>
			<div className='lp-field'>
				<label htmlFor='lp-company'>{c.company}</label>
				<input id='lp-company' {...register('company', { required: c.required })} aria-invalid={!!errors.company} />
				{errors.company && <span className='lp-error'>{errors.company.message}</span>}
			</div>
			<div className='lp-field lp-field-wide'>
				<label htmlFor='lp-email'>{c.email}</label>
				<input
					id='lp-email'
					type='email'
					{...register('email', {
						required: c.required,
						pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: c.invalid },
					})}
					aria-invalid={!!errors.email}
				/>
				{errors.email && <span className='lp-error'>{errors.email.message}</span>}
			</div>
			<div className='lp-field lp-field-wide'>
				<label htmlFor='lp-message'>{c.message}</label>
				<textarea id='lp-message' rows={4} {...register('message')} />
			</div>
			<div className='lp-field-wide lp-form-actions'>
				<button type='submit' className='lp-btn lp-btn-primary' disabled={isSubmitting}>
					{isSubmitting ? c.sending : c.submit}
				</button>
				{status === 'success' && (
					<p className='lp-status is-ok' role='status'>
						<FontAwesomeIcon icon={faCheck} /> {c.success}
					</p>
				)}
				{status === 'error' && (
					<p className='lp-status is-error' role='alert'>
						{c.error}
					</p>
				)}
			</div>
		</form>
	)
}

/* ---------- メインページ ---------- */
export const LandingPage2 = () => {
	const { i18n } = useTranslation()

	// // 初回表示は日本語。ユーザーが言語ボタンで選んだ後は上書きしない
	// useEffect(() => {
	// 	if (!sessionStorage.getItem(LANG_CHOSEN_KEY)) {
	// 		i18n.changeLanguage(DEFAULT_LANG)
	// 	}
	// }, [i18n])

	const code = (i18n.resolvedLanguage || i18n.language || DEFAULT_LANG).slice(0, 2).toLowerCase()
	const lang = landingContent[code] ? code : DEFAULT_LANG
	const c = landingContent[lang]

	const [menuOpen, setMenuOpen] = useState(false)
	const [openFaq, setOpenFaq] = useState(0)

	const changeLang = langCode => {
		sessionStorage.setItem(LANG_CHOSEN_KEY, '1')
		i18n.changeLanguage(langCode)
	}

	const entries = PEOPLE.map((person, i) => ({ person, item: c.stories.items[i] }))
	const rowA = entries.filter((_, i) => i % 2 === 0)
	const rowB = entries.filter((_, i) => i % 2 === 1)
	// 行が空にならないよう、それぞれ2倍に増やす
	const fill = arr => [...arr, ...arr]

	const navItems = [
		['about', c.nav.about],
		['how', c.nav.how],
		['cowork', c.nav.cowork],
		['stories', c.nav.stories],
		['faq', c.nav.faq],
	]

	return (
		<div className='landing-page' lang={lang}>
			{/* ---------- ヘッダー ---------- */}
			<header className='lp-header'>
				<div className='lp-container lp-header-inner'>
					<a href='#top' className='lp-brand' aria-label='JDU Portfolio'>
						<img src='/src/assets/logo.png' alt='JDU' />
						<span>Portfolio</span>
					</a>

					{/* <nav className={`lp-nav${menuOpen ? ' is-open' : ''}`} aria-label='メインメニュー'>
						{navItems.map(([id, label]) => (
							<a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>
								{label}
							</a>
						))}
					</nav> */}

					<div className='lp-header-actions'>
						<div className='lp-lang' role='group' aria-label='言語'>
							{LANGUAGES.map(l => (
								<button key={l.code} type='button' className={lang === l.code ? 'is-active' : ''} aria-pressed={lang === l.code} onClick={() => changeLang(l.code)}>
									{l.label}
								</button>
							))}
						</div>
						<Link to='/login' className='lp-btn lp-btn-ghost lp-hide-sm'>
							{c.login}
						</Link>
						<a href='#access' className='lp-btn lp-btn-primary lp-hide-sm'>
							{c.requestAccess}
						</a>
						<button type='button' className='lp-burger' aria-label='メニュー' aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>
							<FontAwesomeIcon icon={menuOpen ? faXmark : faBars} />
						</button>
					</div>
				</div>
			</header>

			<main id='top'>
				{/* ---------- ヒーロー ---------- */}
				<section className='lp-hero'>
					<div className='lp-container lp-hero-grid'>
						<div className='lp-hero-copy'>
							<h1>{c.hero.title}</h1>
							<p className='lp-lead'>{c.hero.subtitle}</p>
							<div className='lp-hero-cta'>
								<a href='#access' className='lp-btn lp-btn-primary lp-btn-lg'>
									{c.requestAccess}
								</a>
								<Link to='/login' className='lp-btn lp-btn-outline lp-btn-lg'>
									{c.login}
								</Link>
							</div>
							{/* <p className='lp-note'>{c.hero.note}</p> */}
						</div>

						<div className='lp-hero-visual' aria-hidden='true'>
							<div className='lp-profile-card'>
								<div className='lp-profile-head'>
									<Avatar name='Aziza Karimova' hue={222} size={56} src={PEOPLE[0].photo} />
									<div>
										<strong>Aziza Karimova</strong>
										<small>{SAMPLE_ROLE[lang] ?? SAMPLE_ROLE.en}</small>
									</div>
									<span className='lp-jlpt'>JLPT N2</span>
								</div>
								<div className='lp-chips'>
									<span>React</span>
									<span>TypeScript</span>
									<span>Node.js</span>
									<span>Figma</span>
								</div>
								<div className='lp-profile-foot'>
									<FontAwesomeIcon icon={faUserGraduate} />
									<span>{c.hero.sampleProjects}</span>
								</div>
							</div>
							<div className='lp-message-card'>
								<span className='lp-message-icon'>
									<FontAwesomeIcon icon={faBuilding} />
								</span>
								<span>{c.hero.sampleMessage}</span>
							</div>
						</div>
					</div>

					<div className='lp-container'>
						<dl className='lp-stats'>
							{c.stats.map((label, i) => (
								<div key={label}>
									<dt>{STAT_VALUES[i]}</dt>
									<dd>{label}</dd>
								</div>
							))}
						</dl>
					</div>
				</section>

				{/* ---------- 特徴 ---------- */}
				<section className='lp-section' id='about'>
					<div className='lp-container'>
						<div className='lp-section-head'>
							<h2>{c.about.title}</h2>
							<p>{c.about.subtitle}</p>
						</div>
						<div className='lp-feature-grid'>
							{c.about.cards.map((card, i) => (
								<article key={card.title} className='lp-feature'>
									<span className='lp-icon'>
										<FontAwesomeIcon icon={ABOUT_ICONS[i]} />
									</span>
									<h3>{card.title}</h3>
									<p>{card.text}</p>
								</article>
							))}
						</div>
					</div>
				</section>

				{/* ---------- ご利用の流れ ---------- */}
				<section className='lp-section lp-section-tint' id='how'>
					<div className='lp-container'>
						<div className='lp-section-head'>
							<h2>{c.how.title}</h2>
						</div>
						<div className='lp-how-grid'>
							{[
								[c.how.studentTitle, c.how.studentSteps],
								[c.how.recruiterTitle, c.how.recruiterSteps],
							].map(([title, steps]) => (
								<div key={title} className='lp-how-col'>
									<h3>{title}</h3>
									<ol>
										{steps.map(s => (
											<li key={s}>{s}</li>
										))}
									</ol>
								</div>
							))}
						</div>
					</div>
				</section>

				{/* ---------- コワーク ---------- */}
				<section className='lp-section' id='cowork'>
					<div className='lp-container lp-cowork'>
						<div>
							<h2>{c.cowork.title}</h2>
							<p className='lp-lead'>{c.cowork.text}</p>
						</div>
						<ul className='lp-checks'>
							{c.cowork.points.map(p => (
								<li key={p}>
									<span>
										<FontAwesomeIcon icon={faCheck} />
									</span>
									{p}
								</li>
							))}
						</ul>
					</div>
				</section>

				{/* ---------- 利用者の声（無限カルーセル） ---------- */}
				<section className='lp-section lp-section-tint lp-stories' id='stories'>
					<div className='lp-container'>
						<div className='lp-section-head'>
							<h2>{c.stories.title}</h2>
							<p>{c.stories.subtitle}</p>
						</div>
					</div>
					<Marquee entries={fill(rowA)} />
					<Marquee entries={fill(rowB)} reverse />
				</section>

				{/* ---------- よくある質問 ---------- */}
				<section className='lp-section' id='faq'>
					<div className='lp-container lp-faq'>
						<div className='lp-section-head'>
							<h2>{c.faq.title}</h2>
						</div>
						<div className='lp-faq-list'>
							{c.faq.items.map((item, i) => (
								<FaqItem key={item.q} id={i} q={item.q} a={item.a} open={openFaq === i} onToggle={() => setOpenFaq(openFaq === i ? -1 : i)} />
							))}
						</div>
					</div>
				</section>

				{/* ---------- アクセス申請 ---------- */}
				<section className='lp-section lp-access' id='access'>
					<div className='lp-container lp-access-card'>
						<div className='lp-access-copy'>
							<h2>{c.form.title}</h2>
							<p>{c.form.subtitle}</p>
						</div>
						<AccessForm c={c.form} />
					</div>
				</section>
			</main>

			{/* ---------- フッター ---------- */}
			<footer className='lp-footer'>
				<div className='lp-container lp-footer-grid'>
					<div>
						<div className='lp-brand lp-brand-light'>
							<img src='/src/assets/logo.png' alt='JDU' />
							<span>Portfolio</span>
						</div>
						<p>{c.footer.tagline}</p>
					</div>
					<div>
						<h4>{c.footer.pages}</h4>
						{navItems.map(([id, label]) => (
							<a key={id} href={`#${id}`}>
								{label}
							</a>
						))}
					</div>
					<div>
						<h4>{c.footer.contact}</h4>
						{/* 実際の連絡先に置き換えてください */}
						<a href='mailto:info@jdu.uz'>info@jdu.uz</a>
						<a href='https://jdu.uz' target='_blank' rel='noreferrer'>
							jdu.uz
						</a>
					</div>
				</div>
				<div className='lp-container lp-footer-bottom'>
					© {new Date().getFullYear()} Japan Digital University. {c.footer.rights}
				</div>
			</footer>
		</div>
	)
}
