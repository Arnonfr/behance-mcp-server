# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability within this project, please send an email to [your-email@example.com](mailto:your-email@example.com). All security vulnerabilities will be promptly addressed.

Please include the following information in your report:
- Type of vulnerability
- Full paths of source file(s) related to the vulnerability
- Location of affected source code (tag/branch/commit or direct URL)
- Any special configuration required to reproduce the issue
- Step-by-step instructions to reproduce the issue
- Proof-of-concept or exploit code (if possible)
- Impact of the issue, including how an attacker might exploit it

## Security Considerations

### Web Scraping

This project uses Puppeteer for web scraping. Please be aware of the following:

1. **Rate Limiting**: The scraper includes built-in delays and respects rate limits to avoid overwhelming Behance's servers.
2. **User Agent**: The scraper uses a standard user agent string.
3. **Data Usage**: Only scrape data you have the right to access and use.

### Best Practices

- Keep your Node.js and dependencies up to date
- Use the scraper responsibly and ethically
- Don't scrape at high frequencies
- Respect robots.txt and terms of service

## Known Limitations

- The scraper depends on Behance's website structure, which may change
- Rate limiting may occur if scraping too aggressively
- Some content may require authentication to access
