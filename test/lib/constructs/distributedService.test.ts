import { Template } from "aws-cdk-lib/assertions";
import * as cdk from "aws-cdk-lib";
import * as path from "path";
import { BaseConstructs, DistributedService, DistributedServiceProps, CLOUDFRONT_PREFIX_LIST } from "../../../src";
const util = require("util")

describe("DistributedServiceStack", () => {
  test("synthesizes the way we expect", () => {
    const app = new cdk.App();
    
    const baseProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      keyAlias: "alias/abc-eunorth1-key",
      withVpc: true
    }
    const testStack = new cdk.Stack(app, "TestStack", baseProps);
    const base = new BaseConstructs(testStack, "TestStack-baseconstructs", baseProps)

    const props: DistributedServiceProps = {
      ... baseProps,
      domain: {
        distribution: "ui.site.com",
        loadBalancer: "lb.site.com"
      },
      docker: {
        imageUri: "strm/helloworld-http"
      }
    }
    const service = new DistributedService(testStack, "TestStack-service", props, base);
    const template = Template.fromStack(testStack);

    //console.log(util.inspect(template.toJSON(), {showHidden: false, depth: null, colors: true}))

    template.hasResourceProperties("AWS::ECS::Cluster", {
      ClusterName: 'abc-eunorth1-cluster',
    });

    template.hasResourceProperties("AWS::ECS::TaskDefinition", {
      ContainerDefinitions: [{Image: 'strm/helloworld-http'}],
      Family: 'AbcDevEunorth1'
    });

    template.hasResourceProperties("AWS::EC2::SecurityGroupIngress", {
      SourcePrefixListId: CLOUDFRONT_PREFIX_LIST,
      FromPort: 0,
      ToPort: 65535
    });

    template.hasResourceProperties("AWS::ElasticLoadBalancingV2::Listener", {
      Port: 443,
      Protocol: 'HTTPS'
    });

    template.hasResourceProperties("AWS::CertificateManager::Certificate", {
      DomainName: 'lb.site.com',
      ValidationMethod: 'DNS'
    });

    template.hasResourceProperties("AWS::ECS::Service", {
      ServiceName: 'abc-eunorth1-fargate-srv',
      Cluster: { Ref: 'TestStackserviceTestStackserviceclusterD4914B63' },
      DeploymentController: { Type: 'ECS' },
      LoadBalancers: [{ContainerName: 'abc-eunorth1-image-srv',
        ContainerPort: 80}]
    });

    template.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: {
        Aliases: [ 'ui.site.com' ]
      }
    });

  });

  test("throws when neither docker imageUri nor dockerfileDir is provided", () => {
    const app = new cdk.App();
    const baseProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      keyAlias: "alias/abc-eunorth1-key",
      withVpc: true,
    };
    const testStack = new cdk.Stack(app, "ErrStack", baseProps);
    const base = new BaseConstructs(testStack, "Base", baseProps);

    const props: DistributedServiceProps = {
      ...baseProps,
      domain: { distribution: "ui.site.com", loadBalancer: "lb.site.com" },
      docker: {},
    };

    expect(() => new DistributedService(testStack, "Service", props, base)).toThrow(
      "must provide one of the docker arguments"
    );
  });

  test("synthesizes with dockerfileDir and custom capacity", () => {
    const app = new cdk.App();
    const baseProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      keyAlias: "alias/abc-eunorth1-key",
      withVpc: true,
    };
    const testStack = new cdk.Stack(app, "DockerStack", baseProps);
    const base = new BaseConstructs(testStack, "Base", baseProps);

    const props: DistributedServiceProps = {
      ...baseProps,
      domain: { distribution: "ui.site.com", loadBalancer: "lb.site.com" },
      docker: {
        dockerfileDir: path.join(__dirname, "../../resources/docker/hellosrv"),
      },
      capacity: {
        cpuUnits: 1024,
        desiredCount: 2,
        ephemeralStorageGiB: 30,
        memoryLimitMiB: 2048,
        maxCountPercentageThreshold: 200,
        minCountPercentageThreshold: 50,
      },
    };

    new DistributedService(testStack, "Service", props, base);
    const template = Template.fromStack(testStack);

    template.hasResourceProperties("AWS::ECS::Service", {
      DesiredCount: 2,
      DeploymentConfiguration: {
        MaximumPercent: 200,
        MinimumHealthyPercent: 50,
      },
    });
  });
});