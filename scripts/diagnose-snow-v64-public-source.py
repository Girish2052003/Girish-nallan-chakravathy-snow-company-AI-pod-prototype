"""Report public HTTP representation fingerprints without executing source.

Run without options after source drift. --module-dir exercises the comparison
offline. --build-index DIR creates fingerprints only for files with approved
raw hashes and looks up the ETag of the matching public representation.
"""
import argparse
import base64
import concurrent.futures
import difflib
import hashlib
import json
import pathlib
import re
import subprocess
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PINS = json.loads((HERE / 'snow-v64-editor-reference-pins.json').read_text())
INDEX = HERE / 'snow-v64-source-blocks.json'
ORIGIN = 'https://power.snowpod.eu/'
LIMIT = 2_000_000


def digest(data):
    return hashlib.sha256(data).hexdigest()


def summarize(data):
    raw = {'bytes': len(data), 'sha256': digest(data)}
    try:
        body = data.decode('utf-8-sig')
    except UnicodeDecodeError:
        return {**raw, 'kind': 'NON_UTF8', 'canonicalSha256': None, 'blocks': []}
    html = re.match(r'\s*(?:<!doctype\s+html|<html\b|<head\b)', body, re.I)
    lines = body.replace('\r\n', '\n').replace('\r', '\n').splitlines(keepends=True)
    blocks, chunk = [], []
    # Content-dependent line boundaries recover matching blocks after inserted
    # lines. Report changes at block granularity, never output line contents.
    for line in lines:
        b = line.encode()
        chunk.append(b)
        if len(chunk) >= 96 or len(chunk) >= 16 and hashlib.sha256(b).digest()[0] % 32 == 0:
            blocks.append([len(chunk), base64.b64encode(hashlib.sha256(b''.join(chunk)).digest()).decode()])
            chunk = []
    if chunk:
        blocks.append([len(chunk), base64.b64encode(hashlib.sha256(b''.join(chunk)).digest()).decode()])
    return {**raw, 'kind': 'HTML_PREFIX' if html else 'UTF8_TEXT', 'bom': data.startswith(b'\xef\xbb\xbf'),
            'crlfPairs': data.count(b'\r\n'), 'lines': len(lines),
            'canonicalSha256': digest(''.join(lines).encode()), 'blocks': blocks}


def fetch(name):
    # curl stdout (the body) lives in memory. The unprinted temporary header
    # file is removed by the context manager. No redirects or browser involved.
    with tempfile.TemporaryDirectory() as tmp:
        h = pathlib.Path(tmp) / 'headers'
        cmd = ['curl', '--proto', '=https', '--silent', '--show-error', '--max-time', '25',
               '--max-filesize', str(LIMIT), '--dump-header', str(h), ORIGIN + name]
        proc = subprocess.run(cmd, capture_output=True, timeout=30)
        if proc.returncode or len(proc.stdout) > LIMIT:
            return None, {'curlExit': proc.returncode, 'oversize': len(proc.stdout) > LIMIT}
        sections = re.split(rb'\r?\n\r?\n', h.read_bytes())
        final = next((part for part in reversed(sections) if part.startswith(b'HTTP/')), b'')
        status = re.match(rb'HTTP/[0-9.]+\s+([0-9]{3})', final)
        headers = {}
        for line in final.decode('latin1').splitlines()[1:]:
            key, _, value = line.partition(':')
            headers[key.lower()] = value.strip()
        etag = headers.get('etag', '')
        # Log only simple opaque cache validators. Arbitrary service response
        # strings (including URLs, cookie values, text or request IDs) stay private.
        etag = etag if re.fullmatch(r'(?:W/)?"[0-9a-fA-F-]{1,80}"', etag) else None
        mime = headers.get('content-type', '').split(';')[0].lower()
        encoding = headers.get('content-encoding', 'identity').lower()
        meta = {'http': int(status[1]) if status else None, 'etag': etag,
                'type': mime if mime in ('application/javascript', 'text/javascript', 'application/x-javascript',
                                         'text/html', 'application/octet-stream', 'text/plain') else 'OTHER',
                'encoding': encoding if encoding in ('identity', 'gzip', 'br', 'zstd', 'deflate') else 'OTHER'}
        return proc.stdout, meta


def ranges(old, new):
    def span(blocks, lo, hi):
        return {'firstLine': 1 + sum(n for n, _ in blocks[:lo]),
                'lineCount': sum(n for n, _ in blocks[lo:hi])}
    changes = []
    for tag, left, right, a, b in difflib.SequenceMatcher(
            None, [s for _, s in old], [s for _, s in new], autojunk=False).get_opcodes():
        if tag != 'equal':
            changes.append({'op': tag, 'approved': span(old, left, right), 'retrieved': span(new, a, b)})
    return changes


def process(name, opts, refs):
    directory = opts.module_dir or opts.build_index
    if directory:
        data = (directory / name).read_bytes()
        if len(data) > LIMIT:
            raise ValueError('local module exceeds size limit')
        meta = {'origin': 'LOCAL_CACHE'}
    else:
        data, meta = fetch(name)
    if data is None:
        return {'file': name, **meta, 'result': 'FETCH_FAILED'}
    report = summarize(data)
    if opts.build_index:
        if report['sha256'] != PINS[name]:
            raise ValueError('unreviewed source at ' + name)
        remote, meta = fetch(name)
        report['etag'] = meta.get('etag') if remote is not None and digest(remote) == PINS[name] else None
        return report
    approved = refs[name]
    if approved['sha256'] != PINS[name]:
        raise ValueError('corrupt diagnostic index for ' + name)
    changes = ranges(approved['blocks'], report['blocks'])
    return {'file': name, 'approvedSha256': PINS[name], 'approvedBytes': approved['bytes'],
            'approvedEtag': approved['etag'], 'approvedCanonicalSha256': approved['canonicalSha256'],
            **meta, **{k: v for k, v in report.items() if k != 'blocks'},
            'result': 'EXACT' if report['sha256'] == PINS[name] else 'DIFFERENT',
            'changedRanges': len(changes), 'firstChangedLineRanges': changes[:6]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--module-dir', type=pathlib.Path)
    group.add_argument('--build-index', type=pathlib.Path)
    opts = parser.parse_args()
    refs = {} if opts.build_index else json.loads(INDEX.read_text())['modules']
    if refs and set(refs) != set(PINS):
        raise ValueError('diagnostic file inventory differs from reviewed pins')
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(lambda f: process(f, opts, refs), PINS))
    if opts.build_index:
        print(json.dumps({'schema': 'snow.source-block-hashes/1', 'modules': dict(zip(PINS, results))},
                         separators=(',', ':')))
    else:
        for result in results:
            print(json.dumps(result,separators=(',', ':')))
        print('Exact raw SHA-256 matches', sum(r['result']=='EXACT' for r in results), 'of', len(results),
              '| normalized hashes and block ranges are diagnostic only')


if __name__ == '__main__':
    main()
