/**
 * (T1152) A PAGE OF THE WEBSITE THAT THE APP DOES NOT HAVE (a region's list of waters), as the props that make a press a real link (`<a href>`),
 * which a search engine follows. Null on a phone: the app is not the website, and works with no signal; the link is then not drawn.
 */
export declare function siteHref(path: string): { readonly href: string } | null;
