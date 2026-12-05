import { localizedPath, LOCALES, PUBLIC_ROUTES, type Locale } from "../i18n/config.ts";
import { messagesByLocale } from "../i18n/messages.ts";
import { ABOUT_COPY } from "./about-copy.ts";
import { PRIVACY_SECTIONS_EN, PRIVACY_SECTIONS_VI, TERMS_SECTIONS_EN, TERMS_SECTIONS_VI } from "./legal-content.ts";
import { getMarketingContent, type MarketingPageContent } from "./marketing-content.ts";

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
const stopWords = new Set("a an and are can do for how i in is it of on or the to use what when where which will with bang cach cho co cua de gi hay khi lam mot nao nhu nhung sau su tai theo the toi trong tu va ve voi".split(" "));

function words(text: string) {
  const normalized = text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
  return [...segmenter.segment(normalized)].filter((part) => part.isWordLike).map((part) => part.segment);
}

function excerpts(page: MarketingPageContent): string[] {
  const content = [page.lead];
  if ("sections" in page) {
    for (const section of page.sections) {
      content.push(section.title, ...(section.bullets ?? []), ...(section.steps ?? []));
      for (const paragraph of section.paragraphs ?? []) {
        content.push(typeof paragraph === "string" ? paragraph : paragraph.map((part) => typeof part === "string" ? part : part.label).join(""));
      }
      if (section.table) content.push(...section.table.rows.map((row) => row.join(" · ")));
    }
  }
  if ("faq" in page) content.push(...page.faq.map(({ question, answer }) => `${question} ${answer}`));
  if ("highlights" in page) content.push(...page.highlights.map(({ title, body }) => `${title} ${body}`));
  if ("groups" in page) content.push(...page.groups.map(({ title, description }) => `${title} ${description}`));
  if (page.kind === "pricing") content.push(...Object.values(page.planBlurbs));
  return content;
}

function pageCopy(pathname: string, locale: Locale, messages: Record<string, unknown>) {
  const page = locale === "vi" || locale === "en" ? getMarketingContent(pathname, locale) : null;
  if (page) return { title: page.title, description: page.description, content: excerpts(page) };

  if (pathname === "/") {
    const home = messages.Home as typeof import("../messages/en.json").Home;
    const { introLong, qrTypes, faq, comparison } = (messages.App as typeof import("../messages/en.json").App).homeCatalog;
    return {
      title: home.title, description: home.description,
      content: [introLong, comparison.staticBody, comparison.dynamicBody,
        ...Object.values(home).filter((value) => typeof value === "string"), ...qrTypes.map(({ label, description }) => `${label} ${description}`),
        ...faq.map(({ q, a }) => `${q} ${a}`)],
    };
  }
  if (pathname === "/about") {
    const about = locale === "vi" ? ABOUT_COPY.vi : ABOUT_COPY.en;
    return { title: about.title, description: about.description, content: [about.intro, about.productBody, about.operationBody, about.policiesBody] };
  }
  if (pathname === "/privacy" || pathname === "/terms") {
    const legal = messages.Legal as Record<string, string>;
    const privacy = pathname === "/privacy";
    const key = privacy ? "privacy" : "terms";
    const sections = locale === "vi"
      ? (privacy ? PRIVACY_SECTIONS_VI : TERMS_SECTIONS_VI)
      : (privacy ? PRIVACY_SECTIONS_EN : TERMS_SECTIONS_EN);
    return {
      title: legal[`${key}Title`]!, description: legal[`${key}Description`]!,
      content: [legal[`${key}Scope`]!, ...sections.flatMap(({ h, p }) => [legal[h]!, ...p])],
    };
  }
  throw new Error(`Missing agent search content for ${locale} ${pathname}`);
}

async function buildSearchIndex() {
  const pages = PUBLIC_ROUTES.filter((page) => page.published && page.surface === "marketing");
  const copy = await Promise.all(LOCALES.map(async (locale) => {
    const { default: messages } = await messagesByLocale[locale]();
    return [locale, messages] as const;
  }));
  const messagesByLanguage = new Map(copy);
  return pages.flatMap(({ pathname, locales }) => locales.map((locale) => {
    const { title, description, content } = pageCopy(pathname, locale, messagesByLanguage.get(locale)!);
    const titleWords = words(title);
    return {
      pathname, locale, title, description,
      path: localizedPath(locale, pathname),
      titleWords: new Set([...titleWords, ...words(pathname)]),
      titlePhrase: ` ${titleWords.filter((word) => !stopWords.has(word)).join(" ")} `,
      descriptionWords: new Set(words(description)),
      content: content.map((text) => ({ text, tokens: new Set(words(text)) })),
    };
  }));
}

let index: ReturnType<typeof buildSearchIndex> | undefined;

export async function findPublicPages(query: string, preferredLocale: Locale) {
  const queryWords = words(query);
  const keywords = queryWords.filter((word) => !stopWords.has(word));
  const terms = [...new Set(keywords.length ? keywords : queryWords)];
  const phrase = ` ${keywords.join(" ")} `;
  const score = (tokens: Set<string>) => terms.reduce((total, term) => total + Number(tokens.has(term)), 0);

  const pages = await (index ??= buildSearchIndex());
  const matches = pages.flatMap((page) => {
    const titleScore = score(page.titleWords);
    const descriptionScore = score(page.descriptionWords);
    let excerpt = page.description;
    let excerptScore = descriptionScore;
    let bodyScore = 0;
    for (const section of page.content) {
      const sectionScore = score(section.tokens);
      bodyScore = Math.max(bodyScore, sectionScore);
      if (sectionScore > excerptScore) {
        excerpt = section.text;
        excerptScore = sectionScore;
      }
    }
    const phraseBoost = terms.length > 1 && page.titlePhrase.includes(phrase) ? 10 : 0;
    const total = titleScore * 7 + descriptionScore * 3 + bodyScore * 2 + phraseBoost;
    if (!total) return [];
    return [{ pathname: page.pathname, title: page.title, path: page.path, excerpt, score: total + Number(page.locale === preferredLocale) / 2 }];
  });
  const seen = new Set<string>();
  return matches.sort((a, b) => b.score - a.score).filter(({ pathname }) => {
    if (seen.has(pathname)) return false;
    seen.add(pathname);
    return true;
  }).slice(0, 8);
}
