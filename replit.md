# Overview

This is a full-stack web application built with a modern React frontend and Express.js backend. The application serves as a data submission portal that sends text and image data to an n8n webhook for video generation processing. It features PostgreSQL database integration for tracking video generation tasks, object storage for image uploads, and a real-time dashboard for monitoring video generation results. The project is structured as a monorepo with shared TypeScript schemas and follows modern development practices with TypeScript throughout.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and optimized production builds
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management
- **UI Components**: Comprehensive component library based on shadcn/ui with Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming support
- **Form Handling**: React Hook Form with Zod validation resolvers

## Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ESM modules
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Development**: Hot reloading with tsx for rapid development
- **Build**: esbuild for production bundling

## Data Storage Solutions
- **Primary Database**: PostgreSQL via Neon Database serverless connection
- **ORM**: Drizzle ORM with migration support through drizzle-kit
- **Cloud Storage**: Google Cloud Storage for file uploads and asset management
- **Video Generation Tracking**: PostgreSQL table stores task IDs, original submissions, and processing results from n8n workflows

## File Upload System
- **Frontend Upload**: Uppy framework with multiple upload methods (drag-drop, file input, dashboard)
- **Cloud Integration**: Direct upload to Google Cloud Storage with AWS S3 compatibility
- **File Validation**: Client-side validation for file types and size limits (10MB max for images)

## Authentication and Authorization
- **Session Management**: Cookie-based sessions with credential inclusion
- **User Model**: Basic user schema with username/password authentication
- **Storage Interface**: Abstracted storage layer supporting both database and in-memory implementations

## Video Generation Workflow
- **Frontend Submission**: Form captures text input and optional image upload via object storage
- **Database Tracking**: Each submission creates a video_generations record with unique task ID and imageGenerationUrl field
- **n8n Integration**: Form data (including image URLs) sent to n8n webhook for processing
- **Image Processing**: n8n workflow transforms uploaded images into optimized first frames for video generation
- **Real-time Updates**: Frontend polls every 5 seconds for updated results from n8n workflow
- **Result Display**: Only completed videos with actual video files are shown, with clickable original and generated images
- **Image Viewing**: Both original and AI-generated images are clickable for full-size viewing in new tabs

## Development Environment
- **Replit Integration**: Configured for Replit development with cartographer and error overlay plugins
- **Hot Reloading**: Full-stack hot reloading in development mode
- **Type Safety**: Comprehensive TypeScript configuration with strict mode enabled
- **Path Aliases**: Configured import aliases for clean code organization

# External Dependencies

## Core Framework Dependencies
- **@vitejs/plugin-react**: React support for Vite build system
- **express**: Web application framework for Node.js backend
- **wouter**: Lightweight routing library for React frontend

## Database and ORM
- **@neondatabase/serverless**: Serverless PostgreSQL database connection
- **drizzle-orm**: Type-safe ORM for database operations
- **drizzle-kit**: Database migration and schema management tools

## UI and Styling
- **@radix-ui/***: Comprehensive set of unstyled, accessible UI primitives
- **tailwindcss**: Utility-first CSS framework for styling
- **class-variance-authority**: Utility for creating variant-based component APIs
- **clsx** and **tailwind-merge**: Conditional className utilities

## File Upload and Storage
- **@google-cloud/storage**: Google Cloud Storage client for file management
- **@uppy/core** and related plugins: Modern file uploader with multiple transport options
- **@uppy/react**: React integration for Uppy file upload components

## Form Handling and Validation
- **react-hook-form**: Performant forms library with minimal re-renders
- **@hookform/resolvers**: Validation resolvers for various schema libraries
- **zod**: TypeScript-first schema validation library
- **drizzle-zod**: Integration between Drizzle ORM and Zod validation

## State Management and Data Fetching
- **@tanstack/react-query**: Server state management and caching library

## Development Tools
- **typescript**: Static type checking for JavaScript
- **tsx**: TypeScript execution environment for Node.js
- **esbuild**: Fast JavaScript bundler for production builds
- **@replit/vite-plugin-***: Replit-specific development plugins for enhanced DX