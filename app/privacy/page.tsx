import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Shield } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <Link href="/">
          <Button variant="ghost" className="mb-6 gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </Link>

        <Card className="border shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <Shield className="h-6 w-6 text-primary" />
              <div>
                <CardTitle className="text-3xl">Privacy Policy</CardTitle>
                <CardDescription className="mt-1">
                  Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none dark:prose-invert">
            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">1. Introduction</h2>
              <p className="text-muted-foreground mb-4">
                Air Hostess ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, and safeguard your information when you use our crew scheduling and management platform.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">2. Information We Collect</h2>
              <h3 className="text-lg font-medium mb-2">2.1 Account Information</h3>
              <p className="text-muted-foreground mb-4">
                When you create an account, we collect:
              </p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Name and email address</li>
                <li>Organization affiliation</li>
                <li>Role and permissions</li>
                <li>Profile information (optional)</li>
              </ul>

              <h3 className="text-lg font-medium mb-2">2.2 Location Data</h3>
              <p className="text-muted-foreground mb-4">
                With your explicit permission, we may collect your location data to provide location-based services, such as:
              </p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Displaying nearby Uber ride options on the dashboard</li>
                <li>Location data is only accessed when you grant permission and is used solely for the requested service</li>
              </ul>

              <h3 className="text-lg font-medium mb-2">2.3 Usage Data</h3>
              <p className="text-muted-foreground mb-4">
                We automatically collect information about how you interact with our platform, including:
              </p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Pages visited and features used</li>
                <li>Time and date of access</li>
                <li>Browser type and device information</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">3. How We Use Your Information</h2>
              <p className="text-muted-foreground mb-4">We use the collected information to:</p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Provide and maintain our services</li>
                <li>Manage crew scheduling, duties, and leave requests</li>
                <li>Send notifications and updates</li>
                <li>Provide location-based services (e.g., Uber ride options) when requested</li>
                <li>Improve our platform and user experience</li>
                <li>Comply with legal obligations</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">4. Third-Party Services</h2>
              <h3 className="text-lg font-medium mb-2">4.1 Uber API Integration</h3>
              <p className="text-muted-foreground mb-4">
                Our dashboard includes an optional feature that displays Uber ride options based on your current location. When you use this feature:
              </p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>We request your location permission through your browser</li>
                <li>Your location coordinates are sent to Uber's API to retrieve available ride products</li>
                <li>We do not store your location data permanently</li>
                <li>Uber's use of your data is governed by their Privacy Policy</li>
                <li>You can revoke location access at any time through your browser settings</li>
              </ul>
              <p className="text-muted-foreground mb-4">
                For more information about Uber's data practices, please visit:{" "}
                <a href="https://www.uber.com/legal/privacy/users/en/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Uber Privacy Policy
                </a>
              </p>

              <h3 className="text-lg font-medium mb-2">4.2 Other Third-Party Services</h3>
              <p className="text-muted-foreground mb-4">
                We may use other third-party services for:
              </p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Authentication (NextAuth.js)</li>
                <li>Database hosting (MongoDB Atlas)</li>
                <li>Email services</li>
                <li>News feeds (GNews API)</li>
                <li>Flight tracking (AviationStack API)</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">5. Data Security</h2>
              <p className="text-muted-foreground mb-4">
                We implement appropriate technical and organizational measures to protect your personal information, including:
              </p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Encrypted data transmission (HTTPS)</li>
                <li>Secure password hashing</li>
                <li>Role-based access controls</li>
                <li>Regular security assessments</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">6. Your Rights</h2>
              <p className="text-muted-foreground mb-4">You have the right to:</p>
              <ul className="list-disc list-inside text-muted-foreground mb-4 space-y-1">
                <li>Access your personal information</li>
                <li>Correct inaccurate data</li>
                <li>Request deletion of your data</li>
                <li>Opt out of location-based services</li>
                <li>Export your data</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">7. Data Retention</h2>
              <p className="text-muted-foreground mb-4">
                We retain your personal information for as long as necessary to provide our services and comply with legal obligations. Location data used for Uber integration is not stored permanently and is only used for the immediate API request.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">8. Changes to This Policy</h2>
              <p className="text-muted-foreground mb-4">
                We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl font-semibold mb-4">9. Contact Us</h2>
              <p className="text-muted-foreground mb-4">
                If you have any questions about this Privacy Policy or our data practices, please contact your organization administrator or reach out through your organization's designated channels.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
