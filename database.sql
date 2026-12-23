CREATE SCHEMA IF NOT EXISTS libra;
CREATE TABLE IF NOT EXISTS libra.categories(seq serial,"CategoryID" text PRIMARY KEY,"CategoryName" text NOT NULL,"Description" text);
CREATE TABLE IF NOT EXISTS libra.books(seq serial,"BookID" text PRIMARY KEY,"Title" text NOT NULL,"Author" text,"Publisher" text,"PublicationYear" int,
 "CategoryID" text REFERENCES libra.categories,"TotalCopies" int CHECK("TotalCopies">=0),"AvailableCopies" int CHECK("AvailableCopies">=0),"Status" text);
CREATE TABLE IF NOT EXISTS libra.borrowers(seq serial,"BorrowerID" text PRIMARY KEY,"FirstName" text,"LastName" text,"StudentOrFacultyID" text,"ContactNumber" text,"DateRegistered" text,"AccountStatus" text);
CREATE TABLE IF NOT EXISTS libra.staff(seq serial,"StaffID" text PRIMARY KEY,"FirstName" text,"LastName" text,"Position" text,"ContactNumber" text,"Email" text);
CREATE TABLE IF NOT EXISTS libra.transactions(seq serial,"TransactionID" text PRIMARY KEY,"BorrowerID" text REFERENCES libra.borrowers,"StaffID" text REFERENCES libra.staff,
 "BorrowDate" text,"DueDate" text,"ReturnDate" text,"TransactionStatus" text,"LostDate" text,"LostSettlement" text,"Penalty" numeric);
CREATE TABLE IF NOT EXISTS libra.transaction_details(seq serial,"TransactionID" text REFERENCES libra.transactions,"BookID" text REFERENCES libra.books,"Quantity" int,"ReturnDate" text,
 PRIMARY KEY("TransactionID","BookID"));
