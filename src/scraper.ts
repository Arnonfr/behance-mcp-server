import puppeteer, { Browser, Page } from 'puppeteer';
import * as cheerio from 'cheerio';

export interface BehanceProject {
  id: string;
  title: string;
  url: string;
  creator: string;
  creatorUrl: string;
  thumbnail: string;
  views: string;
  appreciations: string;
  comments: string;
  publishedDate: string;
  fields: string[];
  description?: string;
  images: string[];
  tools?: string[];
  tags?: string[];
}

export interface BehanceProfile {
  username: string;
  displayName: string;
  profileUrl: string;
  avatar: string;
  location?: string;
  bio?: string;
  followers: string;
  following: string;
  appreciations: string;
  views: string;
  projectCount: number;
  isHiring?: boolean;
  socialLinks?: Record<string, string>;
  company?: string;
  occupation?: string;
}

export interface BehanceImage {
  id: string;
  url: string;
  projectTitle: string;
  projectUrl: string;
  creator: string;
  width: number;
  height: number;
  size?: string;
  tags?: string[];
  colors?: string[];
}

export interface BehanceJob {
  id: string;
  title: string;
  company: string;
  location: string;
  jobType: string; // full-time, part-time, freelance, etc.
  url: string;
  postedDate: string;
  description?: string;
  salary?: string;
  skills?: string[];
  remote?: boolean;
}

export class BehanceScraper {
  private browser: Browser | null = null;

  async init(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu'
      ]
    });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  private async getPage(): Promise<Page> {
    if (!this.browser) {
      throw new Error('Browser not initialized. Call init() first.');
    }
    const page = await this.browser.newPage();
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );
    await page.setViewport({ width: 1920, height: 1080 });
    return page;
  }

  async searchProjects(keyword: string, maxItems: number = 50): Promise<BehanceProject[]> {
    const page = await this.getPage();
    const projects: BehanceProject[] = [];
    
    try {
      const searchUrl = `https://www.behance.net/search/projects?search=${encodeURIComponent(keyword)}`;
      await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      
      // Wait for project grid to load
      await page.waitForSelector('.ProjectCoverNeue-root-a6v, .ProjectCover-root-2RE, [data-testid="project-cover"]', { timeout: 10000 });
      
      // Scroll to load more projects
      let previousHeight = 0;
      let scrollAttempts = 0;
      const maxScrolls = Math.ceil(maxItems / 20);
      
      while (projects.length < maxItems && scrollAttempts < maxScrolls) {
        const html = await page.content();
        const $ = cheerio.load(html);
        
        const projectElements = $('.ProjectCoverNeue-root-a6v, .ProjectCover-root-2RE, [data-testid="project-cover"], .ProjectCover-cover-1w3');
        
        projectElements.each((index, element) => {
          if (projects.length >= maxItems) return false;
          
          const $el = $(element);
          const link = $el.find('a').first();
          const url = link.attr('href') || '';
          const id = url.split('/').pop() || '';
          
          // Skip if already collected
          if (projects.find(p => p.id === id)) return;
          
          const title = $el.find('.Title-title-lpJ, .ProjectCover-title-2i7, h3').text().trim();
          const creatorEl = $el.find('.OwnerInfo-ownerName-KOV, .ProjectCover-owner-2cd, [data-testid="owner-name"]');
          const creator = creatorEl.text().trim();
          const creatorUrl = creatorEl.closest('a').attr('href') || '';
          const thumbnail = $el.find('img').attr('src') || '';
          const views = $el.find('.ProjectCover-stats-2rI span').first().text().trim();
          const appreciations = $el.find('.ProjectCover-stats-2rI span').eq(1).text().trim() || '0';
          const comments = $el.find('.ProjectCover-stats-2rI span').eq(2).text().trim() || '0';
          const fields: string[] = [];
          $el.find('.ProjectCover-fields-Typ span, .Field-field-1qj').each((_, field) => {
            fields.push($(field).text().trim());
          });
          
          if (id && title) {
            projects.push({
              id,
              title,
              url: url.startsWith('http') ? url : `https://www.behance.net${url}`,
              creator,
              creatorUrl: creatorUrl.startsWith('http') ? creatorUrl : `https://www.behance.net${creatorUrl}`,
              thumbnail,
              views: views || '0',
              appreciations,
              comments,
              publishedDate: '',
              fields,
              images: []
            });
          }
        });
        
        // Scroll down
        previousHeight = await page.evaluate(() => document.body.scrollHeight);
        await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const newHeight = await page.evaluate(() => document.body.scrollHeight);
        if (newHeight === previousHeight) break;
        
        scrollAttempts++;
      }
      
      return projects;
    } finally {
      await page.close();
    }
  }

  async getProjectDetails(projectUrl: string): Promise<Partial<BehanceProject>> {
    const page = await this.getPage();
    
    try {
      await page.goto(projectUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      await page.waitForSelector('.Project-project-2oy, [data-testid="project-root"]', { timeout: 10000 });
      
      const html = await page.content();
      const $ = cheerio.load(html);
      
      const images: string[] = [];
      $('.ImageElement-image-KXS img, .project-module-image img, [data-testid="project-module-image"] img').each((_, img) => {
        const src = $(img).attr('src');
        if (src && !images.includes(src)) {
          images.push(src);
        }
      });
      
      const description = $('.Project-description-2gC, [data-testid="project-description"]').text().trim();
      const tags: string[] = [];
      $('.Project-tag-2vJ, .Tags-tag-35J').each((_, tag) => {
        tags.push($(tag).text().trim());
      });
      
      const tools: string[] = [];
      $('.ToolsTool-icon-3Ai').each((_, tool) => {
        tools.push($(tool).attr('title') || '');
      });
      
      return {
        description,
        images,
        tags,
        tools
      };
    } finally {
      await page.close();
    }
  }

  async searchProfiles(keyword: string, maxItems: number = 50): Promise<BehanceProfile[]> {
    const page = await this.getPage();
    const profiles: BehanceProfile[] = [];
    
    try {
      const searchUrl = `https://www.behance.net/search/users?search=${encodeURIComponent(keyword)}`;
      await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      
      await page.waitForSelector('.UserRow-root-2tK, .UserCard-card-1Ja, [data-testid="user-card"]', { timeout: 10000 });
      
      let previousHeight = 0;
      let scrollAttempts = 0;
      const maxScrolls = Math.ceil(maxItems / 20);
      
      while (profiles.length < maxItems && scrollAttempts < maxScrolls) {
        const html = await page.content();
        const $ = cheerio.load(html);
        
        const userElements = $('.UserRow-root-2tK, .UserCard-card-1Ja, [data-testid="user-card"], .UserListItem-item-2Ea');
        
        userElements.each((index, element) => {
          if (profiles.length >= maxItems) return false;
          
          const $el = $(element);
          const link = $el.find('a').first();
          const profileUrl = link.attr('href') || '';
          const username = profileUrl.split('/').pop() || '';
          
          if (profiles.find(p => p.username === username)) return;
          
          const displayName = $el.find('.UserRow-displayName-3YA, .UserCard-name-3DZ, h3').text().trim();
          const avatar = $el.find('img').attr('src') || '';
          const location = $el.find('.UserRow-location-2i6, .UserCard-location-2UZ').text().trim();
          const followers = $el.find('.UserRow-stats-1nU span').first().text().trim() || '0';
          const appreciations = $el.find('.UserRow-stats-1nU span').eq(1).text().trim() || '0';
          const views = $el.find('.UserRow-stats-1nU span').eq(2)?.text().trim() || '0';
          const projectCount = parseInt($el.find('.UserRow-projectCount-3Hj').text().trim()) || 0;
          const isHiring = $el.text().toLowerCase().includes('hiring');
          
          if (username && displayName) {
            profiles.push({
              username,
              displayName,
              profileUrl: profileUrl.startsWith('http') ? profileUrl : `https://www.behance.net${profileUrl}`,
              avatar,
              location,
              followers,
              following: '0',
              appreciations,
              views,
              projectCount,
              isHiring
            });
          }
        });
        
        previousHeight = await page.evaluate(() => document.body.scrollHeight);
        await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const newHeight = await page.evaluate(() => document.body.scrollHeight);
        if (newHeight === previousHeight) break;
        
        scrollAttempts++;
      }
      
      return profiles;
    } finally {
      await page.close();
    }
  }

  async getProfileDetails(profileUrl: string): Promise<Partial<BehanceProfile>> {
    const page = await this.getPage();
    
    try {
      await page.goto(profileUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      await page.waitForSelector('.Profile-header-2O1, [data-testid="profile-header"]', { timeout: 10000 });
      
      const html = await page.content();
      const $ = cheerio.load(html);
      
      const bio = $('.Profile-bio-2wL, .UserInfo-bio-1c1').text().trim();
      const company = $('.Profile-company-3xK').text().trim();
      const occupation = $('.Profile-occupation-2Xx').text().trim();
      const following = $('.Profile-following-2zK').text().trim() || '0';
      
      const socialLinks: Record<string, string> = {};
      $('.Profile-social-2xK a, .SocialLinks-link-2sQ').each((_, link) => {
        const href = $(link).attr('href') || '';
        const platform = href.includes('instagram') ? 'instagram' :
                        href.includes('twitter') || href.includes('x.com') ? 'twitter' :
                        href.includes('linkedin') ? 'linkedin' :
                        href.includes('dribbble') ? 'dribbble' : 'other';
        socialLinks[platform] = href;
      });
      
      return {
        bio,
        following,
        company,
        occupation,
        socialLinks
      };
    } finally {
      await page.close();
    }
  }

  async searchImages(keyword: string, maxItems: number = 50): Promise<BehanceImage[]> {
    const page = await this.getPage();
    const images: BehanceImage[] = [];
    
    try {
      const searchUrl = `https://www.behance.net/search/images?search=${encodeURIComponent(keyword)}`;
      await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      
      await page.waitForSelector('.Image-module-image-2hB, .ImageGrid-item-3vN, [data-testid="image-item"]', { timeout: 10000 });
      
      let previousHeight = 0;
      let scrollAttempts = 0;
      const maxScrolls = Math.ceil(maxItems / 20);
      
      while (images.length < maxItems && scrollAttempts < maxScrolls) {
        const html = await page.content();
        const $ = cheerio.load(html);
        
        const imageElements = $('.Image-module-image-2hB, .ImageGrid-item-3vN, [data-testid="image-item"], .ImageElement-root-3pw');
        
        imageElements.each((index, element) => {
          if (images.length >= maxItems) return false;
          
          const $el = $(element);
          const img = $el.find('img');
          const url = img.attr('src') || '';
          const id = url.split('/').pop()?.split('?')[0] || `${Date.now()}-${index}`;
          
          if (images.find(i => i.id === id)) return;
          
          const width = parseInt(img.attr('width') || '0');
          const height = parseInt(img.attr('height') || '0');
          const projectTitle = $el.closest('.ProjectCover-root-2RE, [data-testid="project-cover"]').find('h3, .Title-title-lpJ').text().trim();
          const projectUrl = $el.closest('a').attr('href') || '';
          const creator = $el.closest('.ProjectCover-root-2RE, [data-testid="project-cover"]').find('.OwnerInfo-ownerName-KOV').text().trim();
          
          if (url) {
            images.push({
              id,
              url,
              projectTitle,
              projectUrl: projectUrl.startsWith('http') ? projectUrl : `https://www.behance.net${projectUrl}`,
              creator,
              width,
              height
            });
          }
        });
        
        previousHeight = await page.evaluate(() => document.body.scrollHeight);
        await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const newHeight = await page.evaluate(() => document.body.scrollHeight);
        if (newHeight === previousHeight) break;
        
        scrollAttempts++;
      }
      
      return images;
    } finally {
      await page.close();
    }
  }

  async getJobs(maxItems: number = 50, location?: string, category?: string): Promise<BehanceJob[]> {
    const page = await this.getPage();
    const jobs: BehanceJob[] = [];
    
    try {
      let jobsUrl = 'https://www.behance.net/joblist';
      if (location) {
        jobsUrl += `?location=${encodeURIComponent(location)}`;
      }
      if (category) {
        jobsUrl += `${location ? '&' : '?'}category=${encodeURIComponent(category)}`;
      }
      
      await page.goto(jobsUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      
      await page.waitForSelector('.JobCard-card-2iN, .JobListItem-item-3jA, [data-testid="job-card"]', { timeout: 10000 });
      
      let previousHeight = 0;
      let scrollAttempts = 0;
      const maxScrolls = Math.ceil(maxItems / 20);
      
      while (jobs.length < maxItems && scrollAttempts < maxScrolls) {
        const html = await page.content();
        const $ = cheerio.load(html);
        
        const jobElements = $('.JobCard-card-2iN, .JobListItem-item-3jA, [data-testid="job-card"], .JobCard-root-1uV');
        
        jobElements.each((index, element) => {
          if (jobs.length >= maxItems) return false;
          
          const $el = $(element);
          const link = $el.find('a').first();
          const url = link.attr('href') || '';
          const id = url.split('/').pop() || '';
          
          if (jobs.find(j => j.id === id)) return;
          
          const title = $el.find('.JobCard-title-3K2, h3').text().trim();
          const company = $el.find('.JobCard-company-2vN, .JobListItem-company-3jX').text().trim();
          const locationText = $el.find('.JobCard-location-2iM, .JobListItem-location-3xK').text().trim();
          const jobType = $el.find('.JobCard-type-2jK, .JobListItem-type-2jL').text().trim() || 'Full-time';
          const postedDate = $el.find('.JobCard-date-2jL, time').text().trim();
          const remote = locationText.toLowerCase().includes('remote') || $el.text().toLowerCase().includes('remote');
          
          const skills: string[] = [];
          $el.find('.JobCard-skill-2jM, .JobListItem-skill-2vN').each((_, skill) => {
            skills.push($(skill).text().trim());
          });
          
          if (id && title) {
            jobs.push({
              id,
              title,
              company,
              location: locationText,
              jobType,
              url: url.startsWith('http') ? url : `https://www.behance.net${url}`,
              postedDate,
              skills,
              remote
            });
          }
        });
        
        previousHeight = await page.evaluate(() => document.body.scrollHeight);
        await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const newHeight = await page.evaluate(() => document.body.scrollHeight);
        if (newHeight === previousHeight) break;
        
        scrollAttempts++;
      }
      
      return jobs;
    } finally {
      await page.close();
    }
  }

  async getJobDetails(jobUrl: string): Promise<Partial<BehanceJob>> {
    const page = await this.getPage();
    
    try {
      await page.goto(jobUrl, { waitUntil: 'networkidle2', timeout: 60000 });
      await page.waitForSelector('.JobDetail-root-2jK, [data-testid="job-detail"]', { timeout: 10000 });
      
      const html = await page.content();
      const $ = cheerio.load(html);
      
      const description = $('.JobDetail-description-2jL, .JobDescription-root-2jK').text().trim();
      const salary = $('.JobDetail-salary-2jM, .Salary-salary-2jK').text().trim();
      
      return {
        description,
        salary
      };
    } finally {
      await page.close();
    }
  }
}

export default BehanceScraper;
