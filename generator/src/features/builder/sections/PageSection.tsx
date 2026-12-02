/**
 * Content page of the editor: the title, URL slug, optional summary and body
 * of one generated page, plus the buttons that delete it or confirm it and open
 * a new empty one.
 */
import { Button } from "@/components/ui/button";
import RemovePageButton from "@/features/builder/components/RemovePageButton";
import type { BuilderTexts } from "@/features/builder/builder-texts";
import { pageInputId } from "@/features/builder/editor-section";
import BigTextField from "@/features/builder/fields/BigTextField";
import SlugField from "@/features/builder/fields/SlugField";
import TextField from "@/features/builder/fields/TextField";
import { PageTextField, type PageDraft } from "@/lib/catalog/schema";

/** Props of one content page. */
interface PageSectionProps {
  /** Position of the page being edited. */
  index: number;
  /** Content page being edited. */
  page: PageDraft;
  /**
   * Localized validation message of a field, or `undefined` while it is
   * valid; receives the dotted field path, like `pages.0.title`.
   */
  getError: (field: string) => string | undefined;
  /** Called with the field and its new value whenever the user types. */
  onChange: (field: PageTextField, value: string) => void;
  /** Called when the user asks to rebuild the slug from the current title. */
  onGenerateSlug: () => void;
  /** Called when the user removes this page from the site. */
  onRemove: () => void;
  /** Called when the user confirms this page and asks for a new empty one. */
  onAddNext: () => void;
  /** Whether the last add attempt was blocked by issues in this page. */
  showAddError: boolean;
  /** Localized strings; the only difference between locales. */
  texts: BuilderTexts;
}

/**
 * Renders one content page with its editable fields and its page actions, using
 * the page id as the heading while the user has not typed a title yet.
 * @param props Page data, the page draft and its change callbacks.
 * @returns The page markup.
 */
export function PageSection(props: Readonly<PageSectionProps>) {
  const {
    index,
    page,
    getError,
    onChange,
    onGenerateSlug,
    onRemove,
    onAddNext,
    showAddError,
    texts,
  } = props;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">
        {page.title.trim() || `${texts.unnamedPage} ${page.id}`}
      </h2>
      <TextField
        id={pageInputId(index, PageTextField.Title)}
        label={texts.pageTitleLabel}
        placeholder={texts.pageTitlePlaceholder}
        description={texts.pageTitleHint}
        required
        value={page.title}
        errorText={getError(`pages.${index}.${PageTextField.Title}`)}
        onChange={(value) => onChange(PageTextField.Title, value)}
      />
      <SlugField
        id={pageInputId(index, PageTextField.Slug)}
        label={texts.pageSlugLabel}
        generateLabel={texts.generatePageSlug}
        placeholder={texts.pageSlugPlaceholder}
        description={texts.pageSlugHint}
        required
        value={page.slug}
        errorText={getError(`pages.${index}.${PageTextField.Slug}`)}
        onChange={(value) => onChange(PageTextField.Slug, value)}
        onGenerate={onGenerateSlug}
      />
      <TextField
        id={pageInputId(index, PageTextField.Summary)}
        label={texts.pageSummaryLabel}
        placeholder={texts.pageSummaryPlaceholder}
        description={texts.pageSummaryHint}
        value={page.summary}
        errorText={getError(`pages.${index}.${PageTextField.Summary}`)}
        onChange={(value) => onChange(PageTextField.Summary, value)}
      />
      <BigTextField
        id={pageInputId(index, PageTextField.Body)}
        label={texts.pageBodyLabel}
        placeholder={texts.pageBodyPlaceholder}
        description={texts.pageBodyHint}
        required
        value={page.body}
        errorText={getError(`pages.${index}.${PageTextField.Body}`)}
        onChange={(value) => onChange(PageTextField.Body, value)}
      />
      <div className="flex items-center justify-between gap-2">
        <RemovePageButton
          texts={texts}
          onRemove={onRemove}
          trigger={
            <Button type="button" variant="destructive" size="sm">
              {texts.removePage}
            </Button>
          }
        />
        <div className="flex flex-col items-end gap-1">
          <Button type="button" size="sm" onClick={onAddNext}>
            {texts.addNextPage}
          </Button>
          {showAddError && (
            <p className="text-sm text-destructive">{texts.addNextPageError}</p>
          )}
        </div>
      </div>
    </section>
  );
}

export default PageSection;
