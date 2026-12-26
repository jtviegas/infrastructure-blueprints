const util = require("util")
import { Template } from "aws-cdk-lib/assertions";
import * as cdk from "aws-cdk-lib";
import {
  PublicDomainProps,
  PublicDomain,
  CommonStackProps
} from "../../../src";


describe("TestStack", () => {
  test("synthesizes the way we expect", () => {
    const app = new cdk.App();

    const baseProps: CommonStackProps = {
      crossRegionReferences: true,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456" }
    }
    const testStack = new cdk.Stack(app, "TestStack", baseProps);
    
    const props: PublicDomainProps = {
      ...baseProps,
      name: "tgedr.com"
    }

    const publicSubdomain = new PublicDomain(testStack, "PublicDomain", props);
    const template = Template.fromStack(testStack);

    // console.log(util.inspect(template.toJSON(), {showHidden: false, depth: null, colors: true}))

    template.hasResourceProperties("AWS::Route53::HostedZone", {
      Name: 'tgedr.com.'
    });

    template.hasResourceProperties("AWS::CertificateManager::Certificate", {
      DomainName: '*.tgedr.com',
      ValidationMethod: 'DNS'
    });

  });

  test("throws when region is not us-east-1", () => {
    const app = new cdk.App();
    const badRegionProps: PublicDomainProps = {
      crossRegionReferences: true,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      name: "tgedr.com",
    };
    const testStack = new cdk.Stack(app, "BadRegionStack", badRegionProps);
    expect(() => new PublicDomain(testStack, "PublicDomain", badRegionProps)).toThrow(
      "region must be: us-east-1"
    );
  });

  test("throws when crossRegionReferences is false or undefined", () => {
    const app = new cdk.App();
    const baseProps: PublicDomainProps = {
      crossRegionReferences: false,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456" },
      name: "tgedr.com",
    };
    const stackFalse = new cdk.Stack(app, "StackFalse", baseProps);
    expect(() => new PublicDomain(stackFalse, "PublicDomain", baseProps)).toThrow(
      "please allow crossRegionReferences"
    );

    const undefProps: PublicDomainProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456" },
      name: "tgedr.com",
    };
    const stackUndef = new cdk.Stack(app, "StackUndef", undefProps);
    expect(() => new PublicDomain(stackUndef, "PublicDomain", undefProps)).toThrow(
      "please allow crossRegionReferences"
    );
  });
});