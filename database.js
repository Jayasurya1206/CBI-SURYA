/**
 * Crime Reporting and Tracking System - Database Layer
 * Handles localStorage operations, secure password checking, and mock seed data.
 */

class CrimeDB {
  constructor() {
    this.STORAGE_KEY = 'crime_reporting_system_db';
    this.ADMIN_KEY = 'crime_reporting_system_admin';
    this.init();
  }

  // Initialize the database with local storage structure and seed data if empty
  init() {
    if (!localStorage.getItem(this.STORAGE_KEY)) {
      const defaultData = {
        reports: this.getSeedReports(),
        adminConfig: {
          username: 'admin',
          // SHA-256 for 'admin1234'
          passwordHash: '93e13d50b28489814467d0257df388c3a9f0fa9087cf6551b9e078c52086e421' 
        }
      };
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(defaultData));
    }
  }

  // Retrieve full database object
  getData() {
    const raw = localStorage.getItem(this.STORAGE_KEY);
    return raw ? JSON.parse(raw) : { reports: [] };
  }

  // Save database object
  saveData(data) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
  }

  // Fetch all reports
  getAllReports() {
    const data = this.getData();
    return data.reports || [];
  }

  // Save or update a single report
  saveReport(report) {
    const data = this.getData();
    const index = data.reports.findIndex(r => r.id === report.id);
    
    if (index !== -1) {
      // Update existing
      data.reports[index] = report;
    } else {
      // Insert new
      data.reports.unshift(report); // Add to beginning
    }
    
    this.saveData(data);
    return report;
  }

  // Fetch report by tracking ID
  getReportById(id) {
    const reports = this.getAllReports();
    return reports.find(r => r.id.toLowerCase() === id.trim().toLowerCase());
  }

  // Verify Admin Login Credentials
  async verifyAdmin(username, password) {
    const data = this.getData();
    const admin = data.adminConfig || { username: 'admin', passwordHash: '' };

    if (username.toLowerCase() !== admin.username.toLowerCase()) {
      return false;
    }

    const hashedInput = await this.hashPassword(password);
    return hashedInput === admin.passwordHash;
  }

  // SHA-256 hashing utility using Web Crypto API
  async hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Seed Data for initial load
  getSeedReports() {
    const now = new Date();
    
    const formatDate = (daysAgo) => {
      const d = new Date();
      d.setDate(now.getDate() - daysAgo);
      return d.toISOString().split('T')[0];
    };

    return [
      {
        id: 'CASE-7392-AX91',
        title: 'Armed Robbery at Convenience Store',
        category: 'Armed Robbery',
        severity: 'Emergency',
        status: 'Under Investigation',
        location: 'Downtown Market Area - 5th Ave',
        incidentDate: formatDate(2),
        reportedDate: formatDate(2),
        description: 'A masked suspect entered the 24/7 Mart brandishing a handgun. He demanded cash from the register and fled on foot heading East. The suspect is described as wearing a dark hoodie and a blue face mask. No injuries were reported, but cash was stolen.',
        evidence: [],
        reporter: {
          anonymous: false,
          fullName: 'John Doe',
          email: 'johndoe@email.com',
          phone: '+1 (555) 019-2834'
        },
        timeline: [
          { date: formatDate(2), status: 'Pending Review', note: 'Report received online.' },
          { date: formatDate(2), status: 'Under Investigation', note: 'Officer J. Miller assigned. Store security footage retrieved.' }
        ]
      },
      {
        id: 'CASE-4820-KL42',
        title: 'Vandalism & Graffiti on Library Wall',
        category: 'Vandalism',
        severity: 'Low',
        status: 'Resolved',
        location: 'City Public Library - Back Entrance',
        incidentDate: formatDate(7),
        reportedDate: formatDate(6),
        description: 'Red spray paint graffiti was sprayed across the library back doors. The tag is approx. 6ft wide. Maintenance needs to be notified to clean it up.',
        evidence: [],
        reporter: {
          anonymous: true,
          fullName: '',
          email: '',
          phone: ''
        },
        timeline: [
          { date: formatDate(6), status: 'Pending Review', note: 'Report submitted anonymously.' },
          { date: formatDate(5), status: 'Under Investigation', note: 'Facilities maintenance crew notified for paint removal.' },
          { date: formatDate(4), status: 'Resolved', note: 'Graffiti cleaned and removed. Case closed.' }
        ]
      },
      {
        id: 'CASE-1039-WQ55',
        title: 'Suspicious Activity Near School Playground',
        category: 'Suspicious Behavior',
        severity: 'Medium',
        status: 'Pending Review',
        location: 'Westside Elementary Park',
        incidentDate: formatDate(1),
        reportedDate: formatDate(1),
        description: 'A black sedan was spotted parked near the playground gates for over two hours. The driver was seen taking photographs of the park premises. When approached, the driver sped off. License plate partial: 7X-Y91.',
        evidence: [],
        reporter: {
          anonymous: false,
          fullName: 'Sarah Jenkins',
          email: 'sjenkins@email.com',
          phone: '+1 (555) 018-7744'
        },
        timeline: [
          { date: formatDate(1), status: 'Pending Review', note: 'Case logged into system.' }
        ]
      },
      {
        id: 'CASE-8843-TY09',
        title: 'Online Phishing Scam Alert',
        category: 'Cybercrime',
        severity: 'Medium',
        status: 'Under Investigation',
        location: 'Remote (Digital)',
        incidentDate: formatDate(5),
        reportedDate: formatDate(4),
        description: 'Received a highly convincing email masquerading as the city utility department. The link redirected to a clone website demanding social security and bank account information to avoid power cutoff. Discovered it was registered to a foreign server.',
        evidence: [],
        reporter: {
          anonymous: false,
          fullName: 'Robert Chen',
          email: 'rob.chen@techmail.net',
          phone: '+1 (555) 011-8899'
        },
        timeline: [
          { date: formatDate(4), status: 'Pending Review', note: 'Cybercrime unit notified.' },
          { date: formatDate(3), status: 'Under Investigation', note: 'Phishing domain reported to registrar. Domain has been suspended.' }
        ]
      },
      {
        id: 'CASE-5522-PM88',
        title: 'Bicycle Theft from Transit Station',
        category: 'Theft',
        severity: 'Low',
        status: 'Dismissed',
        location: 'Central Metro Station - Bike Racks',
        incidentDate: formatDate(12),
        reportedDate: formatDate(12),
        description: 'Blue Trek mountain bike stolen between 8:00 AM and 5:30 PM. The lock cable was cut. Unfortunately, there was no CCTV coverage pointing directly at the bike racks.',
        evidence: [],
        reporter: {
          anonymous: false,
          fullName: 'Alice Smith',
          email: 'asmith@webmail.org',
          phone: '+1 (555) 015-3322'
        },
        timeline: [
          { date: formatDate(12), status: 'Pending Review', note: 'Report filed.' },
          { date: formatDate(11), status: 'Dismissed', note: 'Insufficient evidence to proceed. Closed due to lack of leads and camera coverage.' }
        ]
      }
    ];
  }
}

// Export database for browser usage
window.CrimeDB = new CrimeDB();
