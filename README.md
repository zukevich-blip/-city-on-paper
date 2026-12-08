# Museum rollback ZIP preservation

This is an isolated maintenance branch, not a source branch for the museum. Its only workflow copies two already-existing GitHub Actions ZIP archives in the same repository. It verifies each original SHA-256 and splits the original bytes into two parts. It does not build or deploy a site or change release pins.

After downloading and unzipping both part artifacts for a version, join their payloads in order and compare the result with the provided checksum manifest:

```sh
cat city-on-paper-1.3.zip.part-00 city-on-paper-1.3.zip.part-01 > city-on-paper-1.3.zip
sha256sum -c city-on-paper-1.3.zip.sha256
```

Use version 1.4 in all filenames for the second archive.
