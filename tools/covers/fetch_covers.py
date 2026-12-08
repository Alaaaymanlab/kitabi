# -*- coding: utf-8 -*-
"""
Kitabi - download the official book covers for the 35-book library.

Run it ONCE on a computer with internet, from inside the book_library folder:
    python fetch_covers.py

What it does for every book in books.json:
  1. If cover_overrides.json has a URL for the book, it uses that URL.
  2. If the book has an ISBN, it gets that exact edition's cover
     (Open Library, then Google Books).
  3. Otherwise it searches Wikipedia, Google Books and Open Library by title + author.
  4. It saves the image as covers/NN.jpg, and keeps the old placeholder
     covers/NN.png if nothing is found.
  5. It updates cover_image (and adds cover_url / cover_source) in
     books.json and books.csv, and writes covers_report.csv so you can check
     every cover by eye.

Needs only Python 3 (no extra packages).
Sources: Open Library, Wikipedia, Google Books (waits and retries if a site says 'too many requests').
"""
import csv, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "Kitabi-student-project/1.0 (covers for a university project)"}
MIN_BYTES = 3000          # smaller files are "no cover" placeholders


def get(url, timeout=25):
    # retries "429 Too Many Requests" with a growing pause
    for attempt in range(4):
        req = urllib.request.Request(url, headers=UA)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:
                time.sleep(10 * (attempt + 1))
                continue
            raise


def get_json(url):
    data, _ = get(url)
    return json.loads(data.decode("utf-8"))


def norm(s):
    """lower-case, drop diacritics/tatweel, unify alef/yaa/taa marbuta, keep letters only"""
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    s = s.replace("ـ", "")
    for a, b in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ى", "ي"), ("ة", "ه")):
        s = s.replace(a, b)
    return re.sub(r"[^\w]+", " ", s).strip()


def author_ok(wanted, found_list):
    if not wanted or "مجهول" in wanted:
        return True
    wt = norm(wanted).split()
    for f in found_list or []:
        ft = set(norm(f).split())
        # the family name must match (shared first names like "أحمد" are not enough)
        if wt and wt[-1] in ft:
            return True
    return False


def google_books(title, author):
    q = 'intitle:"%s"' % title
    if author and "مجهول" not in author:
        q += ' inauthor:"%s"' % author
    url = "https://www.googleapis.com/books/v1/volumes?maxResults=10&printType=books&q=" + urllib.parse.quote(q)
    items = get_json(url).get("items", [])
    for it in items:
        vi = it.get("volumeInfo", {})
        links = vi.get("imageLinks") or {}
        if not links or not author_ok(author, vi.get("authors")):
            continue
        link = links.get("extraLarge") or links.get("large") or links.get("medium") or links.get("thumbnail")
        if not link:
            continue
        link = link.replace("http://", "https://").replace("&edge=curl", "")
        # ask for a bigger image than the default thumbnail
        big = re.sub(r"zoom=\d", "zoom=0", link) if "zoom=" in link else link
        return [big, link], "Google Books: %s" % vi.get("title", "")
    return [], None


def open_library(title, author):
    params = {"title": title, "limit": "10"}
    if author and "مجهول" not in author:
        params["author"] = author
    url = "https://openlibrary.org/search.json?" + urllib.parse.urlencode(params)
    for d in get_json(url).get("docs", []):
        if d.get("cover_i") and author_ok(author, d.get("author_name")):
            cid = d["cover_i"]
            return ["https://covers.openlibrary.org/b/id/%s-L.jpg?default=false" % cid], \
                   "Open Library: %s" % d.get("title", "")
    return [], None


def wikipedia(title, author):
    """book articles on Wikipedia usually show the official first-edition cover"""
    arabic = re.search(r"[\u0600-\u06FF]", title)
    lang = "ar" if arabic else "en"
    names = [title, title + (" (رواية)" if arabic else " (novel)"), title + (" (كتاب)" if arabic else " (book)")]
    for name in names:
        url = "https://%s.wikipedia.org/api/rest_v1/page/summary/%s" % (lang, urllib.parse.quote(name.replace(" ", "_")))
        try:
            d = get_json(url)
        except Exception:
            continue
        if d.get("type") == "disambiguation":
            continue
        text = norm(d.get("extract", "") + " " + d.get("description", ""))
        last = norm(author).split()[-1] if author and "مجهول" not in author else ""
        img = (d.get("originalimage") or d.get("thumbnail") or {}).get("source")
        if img and (not last or last in text):
            return [img], "Wikipedia: %s" % d.get("title", name)
    return [], None


def by_isbn(isbn):
    if not isbn:
        return [], None
    urls = ["https://covers.openlibrary.org/b/isbn/%s-L.jpg?default=false" % isbn]
    try:
        items = get_json("https://www.googleapis.com/books/v1/volumes?q=isbn:%s" % isbn).get("items", [])
        for it in items:
            links = it.get("volumeInfo", {}).get("imageLinks") or {}
            link = links.get("thumbnail")
            if link:
                link = link.replace("http://", "https://").replace("&edge=curl", "")
                urls.append(link)
    except Exception:
        pass
    return urls, "ISBN %s" % isbn


def download(urls, dest):
    for u in urls:
        try:
            data, ctype = get(u)
        except Exception:
            continue
        if len(data) >= MIN_BYTES and ("image" in ctype or data[:3] == b"\xff\xd8\xff" or data[:4] == b"\x89PNG"):
            with open(dest, "wb") as f:
                f.write(data)
            return u
    return None


def main():
    books = json.load(open(os.path.join(HERE, "books.json"), encoding="utf-8"))
    ov_path = os.path.join(HERE, "cover_overrides.json")
    overrides = json.load(open(ov_path, encoding="utf-8")) if os.path.exists(ov_path) else {}
    os.makedirs(os.path.join(HERE, "covers"), exist_ok=True)
    report = []

    for b in books:
        bid = b["book_id"]
        title, author = b["title"], b["author"]
        arabic = b.get("language", "").startswith("ال") or re.search(r"[؀-ۿ]", title)
        dest_rel = "covers/%02d.jpg" % bid
        dest = os.path.join(HERE, dest_rel)
        used, source = None, None

        # already downloaded in an earlier run -> keep it (delete the .jpg to fetch it again)
        if not overrides.get(str(bid)) and os.path.exists(dest) and b.get("cover_image") == dest_rel:
            print("KEPT      #%02d %s" % (bid, title))
            report.append({"book_id": bid, "title": title, "author": author, "status": "OK",
                           "cover_image": dest_rel, "source": b.get("cover_source", ""), "url": b.get("cover_url", "")})
            continue

        if overrides.get(str(bid)):
            used = download([overrides[str(bid)]], dest)
            source = "manual override" if used else None

        if not used and b.get("isbn"):
            urls, src = by_isbn(b["isbn"])
            used = download(urls, dest)
            source = ("Open Library / Google Books, " + src) if used else None

        if not used:
            order = (wikipedia, google_books, open_library) if arabic else (open_library, wikipedia, google_books)
            for finder in order:
                try:
                    urls, src = finder(title, author)
                except Exception as e:
                    urls, src = [], None
                    print("   ! %s failed for #%d: %s" % (finder.__name__, bid, e))
                if urls:
                    used = download(urls, dest)
                    if used:
                        source = src
                        break
                time.sleep(1.5)

        if used:
            b["cover_image"] = dest_rel
            b["cover_url"] = used.replace("?default=false", "")
            b["cover_source"] = source
            status = "OK"
        else:
            b["cover_url"] = ""
            b["cover_source"] = "placeholder (not found - add a URL in cover_overrides.json)"
            status = "NOT FOUND"
        print("%-9s #%02d %s - %s" % (status, bid, title, source or ""))
        report.append({"book_id": bid, "title": title, "author": author, "status": status,
                       "cover_image": b["cover_image"], "source": source or "", "url": b.get("cover_url", "")})
        time.sleep(1)

    json.dump(books, open(os.path.join(HERE, "books.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    with open(os.path.join(HERE, "books.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(books[0].keys()))
        w.writeheader()
        w.writerows(books)

    with open(os.path.join(HERE, "covers_report.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(report[0].keys()))
        w.writeheader()
        w.writerows(report)

    ok = sum(r["status"] == "OK" for r in report)
    print("\nDone: %d of %d covers downloaded. Check covers_report.csv and the covers/ folder by eye." % (ok, len(report)))
    print("For a wrong or missing cover, put its image URL in cover_overrides.json and run the script again.")


if __name__ == "__main__":
    main()
