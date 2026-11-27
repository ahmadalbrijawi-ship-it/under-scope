import { UnderScopeSite as SitePreview } from "./_site";
import { DEFAULT_UNDERSCOPE_CONTENT } from "./_contract";
import "./_group.css";

export function UnderScopeSite() {
  return <SitePreview content={DEFAULT_UNDERSCOPE_CONTENT} onSubmitRequest={async () => { throw new Error("هذه معاينة تصميم فقط. أرسل الطلب من الموقع الفعلي."); }} />;
}
