-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES "Installation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
