#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { BehanceScraper, BehanceProject, BehanceProfile, BehanceImage, BehanceJob } from './scraper.js';

const scraper = new BehanceScraper();

// Tool definitions
const TOOLS: Tool[] = [
  {
    name: 'search_behance_projects',
    description: 'Search for projects on Behance by keyword. Returns project ID, title, URL, creator info, thumbnails, stats (views, appreciations, comments), and creative fields.',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: 'Search keyword (e.g., "graphic design", "branding", "illustration")'
        },
        maxItems: {
          type: 'number',
          description: 'Maximum number of projects to return (default: 50, max: 200)',
          default: 50
        }
      },
      required: ['keyword']
    }
  },
  {
    name: 'get_behance_project_details',
    description: 'Get detailed information about a specific Behance project including full description, all images, tags, and tools used.',
    inputSchema: {
      type: 'object',
      properties: {
        projectUrl: {
          type: 'string',
          description: 'Full URL of the Behance project'
        }
      },
      required: ['projectUrl']
    }
  },
  {
    name: 'search_behance_profiles',
    description: 'Search for user profiles on Behance by keyword. Returns username, display name, avatar, location, followers, appreciations, and project count.',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: 'Search keyword (e.g., "designer", "illustrator", agency name)'
        },
        maxItems: {
          type: 'number',
          description: 'Maximum number of profiles to return (default: 50, max: 200)',
          default: 50
        }
      },
      required: ['keyword']
    }
  },
  {
    name: 'get_behance_profile_details',
    description: 'Get detailed information about a specific Behance user profile including bio, company, occupation, social links, and complete stats.',
    inputSchema: {
      type: 'object',
      properties: {
        profileUrl: {
          type: 'string',
          description: 'Full URL of the Behance profile'
        }
      },
      required: ['profileUrl']
    }
  },
  {
    name: 'search_behance_images',
    description: 'Search for images on Behance by keyword. Returns image URLs with dimensions, associated project info, and creator details.',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: 'Search keyword (e.g., "logo design", "3d render", "photography")'
        },
        maxItems: {
          type: 'number',
          description: 'Maximum number of images to return (default: 50, max: 200)',
          default: 50
        }
      },
      required: ['keyword']
    }
  },
  {
    name: 'get_behance_jobs',
    description: 'Get job listings from Behance. Returns job title, company, location, job type, posted date, required skills, and remote availability.',
    inputSchema: {
      type: 'object',
      properties: {
        maxItems: {
          type: 'number',
          description: 'Maximum number of jobs to return (default: 50, max: 100)',
          default: 50
        },
        location: {
          type: 'string',
          description: 'Filter by location (e.g., "New York", "London", "Remote")',
          default: ''
        },
        category: {
          type: 'string',
          description: 'Filter by category (e.g., "Graphic Design", "UI/UX", "Illustration")',
          default: ''
        }
      }
    }
  },
  {
    name: 'get_behance_job_details',
    description: 'Get detailed information about a specific Behance job listing including full description and salary info.',
    inputSchema: {
      type: 'object',
      properties: {
        jobUrl: {
          type: 'string',
          description: 'Full URL of the Behance job listing'
        }
      },
      required: ['jobUrl']
    }
  }
];

// Initialize scraper on startup
let scraperInitialized = false;

async function initScraper() {
  if (!scraperInitialized) {
    await scraper.init();
    scraperInitialized = true;
  }
}

async function cleanup() {
  if (scraperInitialized) {
    await scraper.close();
    scraperInitialized = false;
  }
}

// Handle tool calls
async function handleToolCall(name: string, args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
  try {
    await initScraper();
    
    switch (name) {
      case 'search_behance_projects': {
        const { keyword, maxItems = 50 } = args;
        const projects = await scraper.searchProjects(keyword, Math.min(maxItems, 200));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                count: projects.length,
                keyword,
                projects
              }, null, 2)
            }
          ]
        };
      }
      
      case 'get_behance_project_details': {
        const { projectUrl } = args;
        const details = await scraper.getProjectDetails(projectUrl);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                url: projectUrl,
                details
              }, null, 2)
            }
          ]
        };
      }
      
      case 'search_behance_profiles': {
        const { keyword, maxItems = 50 } = args;
        const profiles = await scraper.searchProfiles(keyword, Math.min(maxItems, 200));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                count: profiles.length,
                keyword,
                profiles
              }, null, 2)
            }
          ]
        };
      }
      
      case 'get_behance_profile_details': {
        const { profileUrl } = args;
        const details = await scraper.getProfileDetails(profileUrl);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                url: profileUrl,
                details
              }, null, 2)
            }
          ]
        };
      }
      
      case 'search_behance_images': {
        const { keyword, maxItems = 50 } = args;
        const images = await scraper.searchImages(keyword, Math.min(maxItems, 200));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                count: images.length,
                keyword,
                images
              }, null, 2)
            }
          ]
        };
      }
      
      case 'get_behance_jobs': {
        const { maxItems = 50, location, category } = args;
        const jobs = await scraper.getJobs(Math.min(maxItems, 100), location, category);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                count: jobs.length,
                filters: { location, category },
                jobs
              }, null, 2)
            }
          ]
        };
      }
      
      case 'get_behance_job_details': {
        const { jobUrl } = args;
        const details = await scraper.getJobDetails(jobUrl);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                url: jobUrl,
                details
              }, null, 2)
            }
          ]
        };
      }
      
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    console.error(`Error in tool ${name}:`, error);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error occurred'
          }, null, 2)
        }
      ]
    };
  }
}

// Create server
const server = new Server(
  {
    name: 'behance-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Set up request handlers
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOLS,
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  return handleToolCall(request.params.name, request.params.arguments ?? {});
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  
  // Cleanup on exit
  process.on('SIGINT', async () => {
    await cleanup();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    await cleanup();
    process.exit(0);
  });
  
  await server.connect(transport);
  console.error('Behance MCP Server running on stdio');
}

main().catch(console.error);
